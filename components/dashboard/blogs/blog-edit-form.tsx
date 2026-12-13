"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Blog } from "@prisma/client";
import { Loader2 } from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import ImageInput from "@/components/FormInputs/ImageInput";
import VEditor from "./editor";
import { updateBlogContent, updateMetaData } from "@/actions/blogs";
import { generateSlug } from "@/lib/generateSlug";
import CharCounter from "@/components/seo/CharCounter";
import { SeoPreview, SocialPreview } from "@/components/seo/SeoPreview";
import SeoChecklist from "@/components/seo/SeoChecklist";

const PLACEHOLDER = "/placeholder.png";
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL;

export type MetaPros = {
  title: string;
  description: string;
  seoTitle: string;
  slug: string;
  focusKeyword: string;
  canonicalUrl: string;
  noIndex: boolean;
  noFollow: boolean;
  thumbnail: string;
  ogImage: string;
};

type MetaFormValues = Omit<MetaPros, "thumbnail" | "ogImage">;

export default function BlogEditForm({
  initialData,
  editingId,
}: {
  initialData: Blog | null | undefined;
  editingId: string;
}) {
  const [content, setContent] = useState(
    initialData?.content ?? "<p>Write your article here</p>"
  );
  const [imageUrl, setImageUrl] = useState(initialData?.thumbnail ?? PLACEHOLDER);
  const [ogImageUrl, setOgImageUrl] = useState(initialData?.ogImage ?? PLACEHOLDER);
  const [savingContent, setSavingContent] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<MetaFormValues>({
    defaultValues: {
      title: initialData?.title ?? "",
      description: initialData?.description ?? "",
      seoTitle: initialData?.seoTitle ?? "",
      slug: initialData?.slug ?? "",
      focusKeyword: initialData?.focusKeyword ?? "",
      canonicalUrl: initialData?.canonicalUrl ?? "",
      noIndex: initialData?.noIndex ?? false,
      noFollow: initialData?.noFollow ?? false,
    },
  });

  const v = watch();
  const previewTitle = v.seoTitle || v.title;
  const socialImage = ogImageUrl !== PLACEHOLDER ? ogImageUrl : imageUrl;

  async function updateMeta(data: MetaFormValues) {
    setSavingMeta(true);
    try {
      const res = await updateMetaData(editingId, {
        ...data,
        slug: generateSlug(data.slug || data.title),
        thumbnail: imageUrl,
        ogImage: ogImageUrl === PLACEHOLDER ? "" : ogImageUrl,
      });
      if (res?.ok === false) {
        toast.error(res.error ?? "Failed to update post");
        return;
      }
      toast.success("Updated successfully!");
    } catch (error) {
      console.log(error);
      toast.error("Failed to update post");
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleUpdateContent() {
    setSavingContent(true);
    try {
      await updateBlogContent(editingId, content);
      toast.success("Updated successfully");
    } catch (error) {
      console.log(error);
      toast.error("Failed to save content");
    } finally {
      setSavingContent(false);
    }
  }

  return (
    <div className="p-8">
      <h2 className="mb-4 scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0">
        Write your Blog Article
      </h2>

      <Tabs defaultValue="content" className="space-y-8">
        <TabsList className="inline-flex h-auto w-full flex-wrap justify-start gap-4 rounded-none border-b bg-transparent p-0">
          {["content", "meta", "more"].map((feature) => (
            <TabsTrigger
              key={feature}
              value={feature}
              className="inline-flex items-center gap-2 border-b-2 border-transparent px-8 pb-3 pt-2 capitalize data-[state=active]:border-primary"
            >
              {feature}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* ---------------- CONTENT + LIVE SEO CHECKLIST ---------------- */}
        <TabsContent value="content" className="space-y-8">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-6">
              <VEditor
                variant="default"
                content={content}
                setContent={setContent}
                isEditable={true}
              />
              {savingContent ? (
                <Button disabled>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Please wait
                </Button>
              ) : (
                <Button onClick={handleUpdateContent}>Save and Publish Blog</Button>
              )}
            </div>

            <div className="xl:sticky xl:top-4 xl:self-start">
              <SeoChecklist
                html={content}
                title={v.title}
                seoTitle={v.seoTitle}
                metaDescription={v.description}
                slug={v.slug}
                focusKeyword={v.focusKeyword}
                thumbnail={imageUrl}
                siteUrl={SITE_URL}
              />
            </div>
          </div>
        </TabsContent>

        {/* ---------------- META ---------------- */}
        <TabsContent value="meta" className="space-y-8">
          <form className="text-zinc-900" onSubmit={handleSubmit(updateMeta)}>
            <div className="grid grid-cols-12 gap-6 py-8">
              <div className="col-span-full space-y-6 lg:col-span-8">
                {/* Post + search appearance */}
                <Card>
                  <CardHeader>
                    <CardTitle>Search appearance</CardTitle>
                    <CardDescription>
                      Controls how this post looks in Google results.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-6">
                    <SeoPreview
                      title={previewTitle}
                      description={v.description}
                      slug={v.slug}
                      siteUrl={SITE_URL}
                    />

                    <div>
                      <Label htmlFor="title">Post title (H1)</Label>
                      <Input
                        id="title"
                        {...register("title", { required: "Title is required" })}
                      />
                      {errors.title && (
                        <p className="mt-1 text-sm text-red-500">{errors.title.message}</p>
                      )}
                    </div>

                    <div>
                      <Label htmlFor="seoTitle">SEO title</Label>
                      <Input
                        id="seoTitle"
                        placeholder={v.title || "Defaults to the post title"}
                        {...register("seoTitle")}
                      />
                      <CharCounter value={previewTitle} min={30} max={60} />
                    </div>

                    <div>
                      <Label htmlFor="description">Meta description</Label>
                      <Textarea id="description" rows={3} {...register("description")} />
                      <CharCounter value={v.description} min={120} max={160} />
                    </div>

                    <div>
                      <Label htmlFor="slug">URL slug</Label>
                      <div className="flex gap-2">
                        <Input
                          id="slug"
                          {...register("slug", {
                            required: "Slug is required",
                            onBlur: (e) =>
                              setValue("slug", generateSlug(e.target.value), {
                                shouldDirty: true,
                              }),
                          })}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            setValue("slug", generateSlug(v.title), { shouldDirty: true })
                          }
                        >
                          From title
                        </Button>
                      </div>
                      {errors.slug && (
                        <p className="mt-1 text-sm text-red-500">{errors.slug.message}</p>
                      )}
                      <p className="mt-1 text-xs text-amber-600">
                        Changing the slug of a published post breaks existing links to it.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* Keyword + indexing */}
                <Card>
                  <CardHeader>
                    <CardTitle>Keyword and indexing</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-6">
                    <div>
                      <Label htmlFor="focusKeyword">Focus keyword</Label>
                      <Input
                        id="focusKeyword"
                        placeholder="e.g. peptide storage guide"
                        {...register("focusKeyword")}
                      />
                      <p className="mt-1 text-xs text-muted-foreground">
                        Powers the live SEO checklist on the Content tab.
                      </p>
                    </div>

                    <div>
                      <Label htmlFor="canonicalUrl">Canonical URL (optional)</Label>
                      <Input
                        id="canonicalUrl"
                        placeholder="https://..."
                        {...register("canonicalUrl")}
                      />
                      <p className="mt-1 text-xs text-muted-foreground">
                        Leave empty to use this post's own URL. Only set it if the content
                        is originally published elsewhere.
                      </p>
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <p className="text-sm font-medium">Hide from search engines (noindex)</p>
                        <p className="text-xs text-muted-foreground">
                          The post stays live but won't appear in Google.
                        </p>
                      </div>
                      <Switch
                        checked={v.noIndex}
                        onCheckedChange={(c) => setValue("noIndex", c, { shouldDirty: true })}
                      />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <p className="text-sm font-medium">Don't follow links (nofollow)</p>
                        <p className="text-xs text-muted-foreground">
                          Tells search engines not to pass authority through links on this page.
                        </p>
                      </div>
                      <Switch
                        checked={v.noFollow}
                        onCheckedChange={(c) => setValue("noFollow", c, { shouldDirty: true })}
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="col-span-full lg:col-span-4">
                <div className="grid auto-rows-max items-start gap-4">
                  <ImageInput
                    title="Blog thumbnail"
                    imageUrl={imageUrl}
                    setImageUrl={setImageUrl}
                    endpoint="blogImage"
                  />
                  <ImageInput
                    title="Social share image (optional, 1200×630)"
                    imageUrl={ogImageUrl}
                    setImageUrl={setOgImageUrl}
                    endpoint="blogImage"
                  />
                  <SocialPreview
                    title={previewTitle}
                    description={v.description}
                    image={socialImage}
                    siteUrl={SITE_URL}
                  />
                </div>
              </div>
            </div>

            {savingMeta ? (
              <Button disabled>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Updating please wait...
              </Button>
            ) : (
              <Button type="submit">Update Post</Button>
            )}
          </form>
        </TabsContent>

        <TabsContent value="more" className="space-y-8">
          <h2>Categories</h2>
        </TabsContent>
      </Tabs>
    </div>
  );
}