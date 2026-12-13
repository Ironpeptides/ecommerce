"use server";
import { ResetPasswordEmail } from "@/components/email-templates/reset-password";
import { db } from "@/prisma/db";
import { InvitedUserProps, UserProps } from "@/types/types";
import bcrypt, { compare } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { PasswordProps } from "@/components/Forms/ChangePasswordForm";
import { Resend } from "resend";
import { generateToken } from "@/lib/token";
import { z } from "zod";
import { OrgData } from "@/components/Forms/RegisterForm";
import { generateOTP } from "@/lib/generateOTP";
import VerifyEmail from "@/components/email-templates/verify-email";
import {
  getUserRoleTemplate,
  BUYER_USER_ROLE,
} from "@/lib/auth/roleDefaults";
import { InviteData } from "@/components/Forms/users/UserInvitationForm";
import InvitationEmail from "@/components/email-templates/user-invite";
import { assertPermission, ForbiddenError } from "@/lib/auth/guards.server";
import "dotenv/config";
import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";
import { hasPermission } from "@/config/permissions";
import { redactUser } from "@/lib/auth/redact";
// import { generateNumericToken } from "@/lib/token";
const resend = new Resend(process.env.RESEND_API_KEY);
const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;






const UpdateUserSchema = z.object({
  firstName: z.string().min(2, "First name must be at least 2 characters"),
  lastName: z.string().min(2, "Last name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(10, "Phone number must be at least 10 digits"),
  jobTitle: z.string().optional(),
  image: z.string().optional(),
});
type UpdateUserInput = z.infer<typeof UpdateUserSchema>;


function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function buildUniqueSlug(name: string) {
  const base = slugify(name) || "org";
  return `${base}-${Date.now()}-${randomUUID().slice(0, 6)}`;
}


export async function createUser(data: UserProps, orgData: OrgData) {
  const { email, password, firstName, lastName, name, phone, image, role } = data;

  // ── CHANGED ── resolve the role template before the transaction so any
  // invalid role name fails fast, outside the DB round-trip.
  const requestedRoleName = role ?? BUYER_USER_ROLE.roleName;
  let roleTemplate;
  try {
    roleTemplate = getUserRoleTemplate(requestedRoleName);
  } catch (err) {
    console.error("Invalid role requested:", requestedRoleName, err);
    return {
      error: `Role "${requestedRoleName}" does not exist.`,
      status: 400,
      data: null,
    };
  }

  try {
    // 1. Heavy CPU tasks OUTSIDE the database transaction
    const hashedPassword = await bcrypt.hash(password, 10);
    const token = generateOTP();

    // 2. Database operations inside the transaction
    const transactionResult = await db.$transaction(async (tx) => {
      // Check for existing users
      const existingUserByEmail = await tx.user.findUnique({
        where: { email },
      });
      if (existingUserByEmail) {
        return {
          error: `This email ${email} is already in use`,
          status: 409,
          data: null,
        };
      }

      const existingUserByPhone = await tx.user.findUnique({
        where: { phone },
      });
      if (existingUserByPhone) {
        return {
          error: `This Phone number ${phone} is already in use`,
          status: 409,
          data: null,
        };
      }

      // Prepare Organisation Data
      const defaultOrgParams = {
        name: "Biomatrixlabs",
        timezone: "America/Mexico_City",
        currency: "MXN",
        country: "Mexico",
      };

      const baseOrgData = orgData || defaultOrgParams;
      const orgName = baseOrgData.name?.trim() || "Biomatrixlabs";
      const requestedSlug = orgData?.slug?.trim();

      const existingOrganisation = requestedSlug
        ? await tx.organisation.findUnique({
            where: { slug: requestedSlug },
          })
        : null;

      // Create org or use existing
      const org = existingOrganisation
        ? existingOrganisation
        : await tx.organisation.create({
            data: {
              name: orgName,
              timezone: baseOrgData.timezone ?? defaultOrgParams.timezone,
              currency: baseOrgData.currency ?? defaultOrgParams.currency,
              country: baseOrgData.country ?? defaultOrgParams.country,
              slug: buildUniqueSlug(orgName),
            },
          });

      // ── CHANGED ── look up role scoped by orgId, using the resolved
      // template's roleName. This prevents cross-tenant role reuse.
      let selectedRole = await tx.role.findFirst({
        where: {
          roleName: roleTemplate.roleName,
          orgId: org.id,
        },
      });

      // ── CHANGED ── create the role for this org if it doesn't exist yet.
      if (!selectedRole) {
        selectedRole = await tx.role.create({
          data: {
            ...roleTemplate,
            orgId: org.id,
          },
        });
      }

      // Create user
      const newUser = await tx.user.create({
        data: {
          email,
          password: hashedPassword,
          firstName,
          orgId: org.id,
          orgName: org.name,
          lastName,
          name,
          phone,
          token,
          image,
          roles: {
            connect: { id: selectedRole.id }, // ── CHANGED ── was defaultRole.id
          },
        },
        include: {
          roles: true,
        },
      });

      return { user: newUser };
    });

    // Check if transaction returned early due to user conflict
    if ("error" in transactionResult) {
      return transactionResult;
    }

    // 3. Network operations OUTSIDE the transaction
    const verificationCode = transactionResult.user.token ?? "";

    const { data: emailData, error: emailError } = await resend.emails.send({
      from: `Biomatrixlabs <support@biomatrixlabs.com>`,
      to: email,
      subject: "Verify your Account",
      react: VerifyEmail({ verificationCode }),
    });

    if (emailError) {
      console.error("Resend Email Error:", emailError);
    }

    return {
      error: null,
      status: 200,
      data: {
        id: transactionResult.user.id,
        email: transactionResult.user.email,
      },
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const target = (error.meta?.target as string[] | undefined)?.join(", ");
      console.error("Unique constraint violation on:", target, error);
      return {
        error: `Something went wrong setting up your account. Please try again.`,
        status: 409,
        data: null,
      };
    }

    console.error("Error creating user:", error);
    return {
      error: `Something went wrong, Please try again`,
      status: 500,
      data: null,
    };
  }
}

export async function createInvitedUser(data: InvitedUserProps) {
  const { email, password, firstName, lastName, name, phone, image, orgId, roleId, orgName } = data;

  try {
    // Use a transaction for atomic operations
    return await db.$transaction(async (tx) => {
      // Check for existing users
      const existingUserByEmail = await tx.user.findUnique({
        where: { email },
      });

      const existingUserByPhone = await tx.user.findUnique({
        where: { phone },
      });

      if (existingUserByEmail) {
        return {
          error: `This email ${email} is already in use`,
          status: 409,
          data: null,
        };
      }

      if (existingUserByPhone) {
        return {
          error: `This Phone number ${phone} is already in use`,
          status: 409,
          data: null,
        };
      }

      

      



      

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);
      
      // Create user with role
      const newUser = await tx.user.create({
        data: {
          email,
          password: hashedPassword,
           // role, This is for ecommerce
          firstName,
          orgId: orgId,
          orgName: orgName,
          lastName,
          name,
          phone,
          isVerified: true,
          image,
          roles: {
            connect: {
              id: roleId,
            },
          },
        }
      });


      // Update the status of the Invite

      await db.invite.update({
        where: {
          email
        },
        data: {
          status: true,
        },
      });

      return {
        error: null,
        status: 200,
        data: {id:newUser.id, email:newUser.email},
      };
    });
  } catch (error) {
    console.error("Error creating user:", error);
    return {
      error: `Something went wrong, Please try again`,
      status: 500,
      data: null,
    };
  }
}
export async function getAllMembers() {
  const user = await assertPermission("users.read");
  const showPii = hasPermission(user.permissions, "users.read.pii");

  try {
    const members = await db.user.findMany({
      select: {
        id: true,
        name: true,
      },
    });

    // name is not in USER_PII, so this is effectively a no-op,
    // but kept for consistency
    return members.map((m) => redactUser(m, { showPii }));
  } catch (error) {
    console.error("Error fetching members:", error);
    return [];
  }
}

export async function getAllUsers() {
  const user = await assertPermission("users.read");
  const showPii = hasPermission(user.permissions, "users.read.pii");

  try {
    const users = await db.user.findMany({
      orderBy: {
        createdAt: "desc",
      },
      include: {
        roles: true,
      },
    });

    return users.map((u) => redactUser(u, { showPii }));
  } catch (error) {
    console.error("Error fetching users:", error);
    return [];
  }
}

export async function getOrgUsers(orgId: string) {
  const user = await assertPermission("users.read");
  const showPii = hasPermission(user.permissions, "users.read.pii");

  try {
    const users = await db.user.findMany({
      orderBy: {
        createdAt: "desc",
      },
      where: {
        orgId,
      },
      include: {
        roles: true,
      },
    });

    return users.map((u) => redactUser(u, { showPii }));
  } catch (error) {
    console.error("Error fetching org users:", error);
    return [];
  }
}

export async function getOrgInvites(orgId: string) {
  // Invites only expose email (PII), but there is no redactInvite helper yet.
  // We still gate the permission the same way.
  await assertPermission("users.read");

  try {
    const invites = await db.invite.findMany({
      orderBy: {
        createdAt: "desc",
      },
      where: {
        orgId,
      },
      select: {
        id: true,
        email: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Optional: manually redact email if the caller does not have PII permission.
    // Uncomment the block below if you want this behaviour.
    /*
    const currentUser = await assertPermission("users.read"); // or reuse the user from above
    const showPii = hasPermission(currentUser.permissions, "users.read.pii");
    if (!showPii) {
      return invites.map((inv) => ({ ...inv, email: "[redacted]" }));
    }
    */

    return invites;
  } catch (error) {
    console.error("Error fetching org invites:", error);
    return [];
  }
}

export async function getOrgBuyers(orgId: string) {
   await assertPermission("users.read");
  try {
    const buyers = await db.user.findMany({
      where: {
        // Use the exact system name stored in your Role table
        roles: {
          some: {
            roleName: "buyer", // OR "BUYER" - must match your DB seed exactly
          },
        },
      },
      include: {
        roles: true,
        orders: true, // Useful if you want to calculate 'totalOrders' later
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return buyers;
  } catch (error) {
    console.error("Error fetching buyers:", error);
    return [];
  }
}

export async function deleteUser(id: string) {
   await assertPermission("users.delete");
  try {
    const user = await db.user.findUnique({
      where: {
        id,
      },
      select:{
        email: true,
      }
    })

    await db.invite.delete({
      where:{
        email: user?.email
      }
    })

    const deleted = await db.user.delete({
      where: {
        id,
      },
    });

    return {
      ok: true,
      data: deleted,
    };
  } catch (error) {
    console.log(error);
  }
}

export async function getUserById(id: string) {
  try {
    const user = await db.user.findUnique({
      where: {
        id,
      },
    });
    return user;
  } catch (error) {
    console.log(error);
  }
}
export async function sendResetLink(email: string) {
  try {
    const user = await db.user.findUnique({
      where: {
        email,
      },
    });
    if (!user) {
      return {
        status: 404,
        error: "We cannot associate this email with any user",
        data: null,
      };
    }
    const token = generateToken();
    const update = await db.user.update({
      where: {
        email,
      },
      data: {
        token,
      },
    });
    const userFirstname = user.firstName ?? undefined;

    const resetPasswordLink = `${baseUrl}/reset-password?token=${token}&&email=${email}`;
    const { data, error } = await resend.emails.send({
      from: "Biomatrixlabs <support@biomatrixlabs.com>",
      to: email,
      subject: "Reset Password Request",
      react: ResetPasswordEmail({ userFirstname, resetPasswordLink }),
    });
    if (error) {
      return {
        status: 404,
        error: error.message,
        data: null,
      };
    }
    console.log(data);
    return {
      status: 200,
      error: null,
      data: data,
    };
  } catch (error) {
    console.log(error);
    return {
      status: 500,
      error: "We cannot find your email",
      data: null,
    };
  }
}

export async function updateUserPassword(id: string, data: PasswordProps) {
  const existingUser = await db.user.findUnique({
    where: {
      id,
    },
  });
  // Check if the Old Passw = User Pass
  let passwordMatch: boolean = false;
  //Check if Password is correct
  if (existingUser && existingUser.password) {
    // if user exists and password exists
    passwordMatch = await compare(data.oldPassword, existingUser.password);
  }
  if (!passwordMatch) {
    return { error: "Old Password Incorrect", status: 403 };
  }
  const hashedPassword = await bcrypt.hash(data.newPassword, 10);
  try {
    const updatedUser = await db.user.update({
      where: {
        id,
      },
      data: {
        password: hashedPassword,
      },
    });
    revalidatePath("/dashboard/settings/profile");
    return { error: null, status: 200 };
  } catch (error) {
    console.log(error);
  }
}
export async function resetUserPassword(
  email: string,
  token: string,
  newPassword: string
) {
  const user = await db.user.findUnique({
    where: {
      email,
      token,
    },
  });
  if (!user) {
    return {
      status: 404,
      error: "Please use a valid reset link",
      data: null,
    };
  }
  const hashedPassword = await bcrypt.hash(newPassword, 10);
  try {
    const updatedUser = await db.user.update({
      where: {
        email,
        token,
      },
      data: {
        password: hashedPassword,
      },
    });
    return {
      status: 200,
      error: null,
      data: null,
    };
  } catch (error) {
    console.log(error);
  }
}

export async function updateUser(userId: string, data: UpdateUserInput) {
   await assertPermission("users.update");
  try {
    // Validate input data
    const validatedData = UpdateUserSchema.parse(data);

    // Check if email is being changed and if it's already taken
    if (data.email) {
      const existingUser = await db.user.findFirst({
        where: {
          email: data.email,
          NOT: {
            id: userId,
          },
        },
      });

      if (existingUser) {
        return {
          error: "Email already in use",
        };
      }
    }

    // Check if phone is being changed and if it's already taken
    if (data.phone) {
      const existingUser = await db.user.findFirst({
        where: {
          phone: data.phone,
          NOT: {
            id: userId,
          },
        },
      });

      if (existingUser) {
        return {
          error: "Phone number already in use",
        };
      }
    }

    // Update user
    const updatedUser = await db.user.update({
      where: {
        id: userId,
      },
      data: {
        firstName: validatedData.firstName,
        lastName: validatedData.lastName,
        email: validatedData.email,
        phone: validatedData.phone,
        jobTitle: validatedData.jobTitle,
        name: `${validatedData.firstName} ${validatedData.lastName}`, // Update full name
        image: validatedData.image,
      },
    });
    // Revalidate user data
    revalidatePath("/dashboard/settings/profile");
    revalidatePath("/dashboard");
    return {
      data: updatedUser,
      error: null,
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        error: "Invalid data provided",
      };
    }

    if (error instanceof Error) {
      return {
        error: error.message,
      };
    }
    return {
      error: "Something went wrong",
    };
  }
}

export async function verifyOTP(userId:string, otp:string){
  try {
    const user = await db.user.findUnique({
      where: {
        id:userId
      }
    })

    if(user?.token !== otp){
      return {
        status:403,
      }
    }

    const update = await db.user.update({
      where: {
        id:userId,
      },
      data: {
        isVerified: true,
      },
    });

    return {
      status:200
    }
    
  } catch (error) {

    return {
      status:403,
    }
    
  }

}

export async function getCurrentUsersCount(){
   await assertPermission("users.read");
  try {
    const count = await db.user.count();

    return count;
    
  } catch (error) {
    console.log(error)
    return 0
    
  }
}



export async function sendInvite(data: InviteData) {

  await assertPermission("users.create");
  const { email, orgId, orgName, roleId, roleName, userFirstname, invitedBy} = data;

  try {
  
 // Check for existing users
      const existingUserByEmail = await db.user.findUnique({
        where: { email},
      });

      

      if (existingUserByEmail) {
        return {
          error: `This email ${email} is already in use`,
          status: 409,
          data: null,
        };
      }

      // Check if already invited


      const existingInvite = await db.invite.findFirst({
        where: { email},
      });


      if (existingInvite) {
        return {
          error: `This user ${email} is already invited`,
          status: 409,
          data: null,
        };
      }

      // Create the Invite

       await db.invite.create({
  data: {
    email,
    orgId,
  },
});

      // Send the verification email

      const inviteLink = `${baseUrl}/user-invite/${orgId}?roleId=${roleId}&&email=${email}&&orgName=${orgName}`
      
      const { data, error } = await resend.emails.send({
      from:  `Biomatrixlabs <support@biomatrixlabs.com>`, 
      to: email,
      subject: `Welcome to Biomatrixlabs - ${roleName} Role Invitation`,
      react: InvitationEmail({ orgName,roleName,inviteLink, userFirstname, invitedBy }),
    });

    if(error){
      console.log(error)

      return {
        error: `Something went wrong,Please try again`,
        status: 500,
        data: null,
      }

    }

    console.log(data);
    revalidatePath("/dashboard/users")

    return {
      error:null,
      status:200,
      data,
    }
  } catch (error) {
    console.error("Error inviting user:", error);
    return {
      error: `Something went wrong, Please try again`,
      status: 500,
      data: null,
    };
  }
}





