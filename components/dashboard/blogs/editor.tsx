"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useEditor, EditorContent, BubbleMenu } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import TextAlign from "@tiptap/extension-text-align";
import CharacterCount from "@tiptap/extension-character-count";
import Placeholder from "@tiptap/extension-placeholder";

import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Code,
  Image as ImageIcon,
  Undo,
  Redo,
  Quote,
  Eye,
  Link as LinkIcon,
  Unlink,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
} from "lucide-react";

interface EditorProps {
  variant?: "default" | "compact";
  initialContent?: string;
  content?: string;
  setContent?: (content: string) => void;
  isEditable?: boolean;
}

const normalizeUrl = (url: string) => {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

export default function VEditor({
  variant = "default",
  initialContent = "<p></p>",
  content,
  setContent,
  isEditable = true,
}: EditorProps) {
  const [showPreview, setShowPreview] = useState(false);
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const [showImageDialog, setShowImageDialog] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const editor = useEditor({
    immediatelyRender: false, // required for Next.js SSR
    extensions: [
      StarterKit,
      Image,
      Link.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        HTMLAttributes: {
          class: "text-blue-500 underline",
          rel: "noopener noreferrer nofollow",
        },
      }),
      Subscript,
      Superscript,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      CharacterCount,
      Placeholder.configure({ placeholder: "Start writing your article..." }),
    ],
    // Only used once, on mount. After that the editor owns its content.
    content: content ?? initialContent,
    editable: isEditable,
    editorProps: {
      attributes: {
        class: `${
          variant === "default" ? "min-h-[20cm]" : "h-40"
        } w-full mx-auto p-4 shadow-lg border rounded-lg prose prose-sm sm:prose lg:prose-lg xl:prose-xl max-w-none focus:outline-none bg-white overflow-y-auto`,
      },
    },
    onUpdate: ({ editor }) => {
      setContent?.(editor.getHTML());
    },
  });

  // Sync EXTERNAL changes only (e.g. parent loads a different post).
  // The guard stops the echo of the editor's own updates from resetting the cursor.
  useEffect(() => {
    if (!editor || content === undefined) return;
    if (editor.isFocused) return;
    if (content !== editor.getHTML()) {
      editor.commands.setContent(content, false);
    }
  }, [content, editor]);

  useEffect(() => {
    editor?.setEditable(isEditable);
  }, [editor, isEditable]);

  const openLinkDialog = useCallback(() => {
    if (!editor) return;
    setLinkUrl(editor.getAttributes("link").href ?? "");
    setShowLinkDialog(true);
  }, [editor]);

  if (!editor) return null;

  const applyLink = () => {
    const href = normalizeUrl(linkUrl);
    const chain = editor.chain().focus().extendMarkRange("link");
    if (href) chain.setLink({ href }).run();
    else chain.unsetLink().run();
    setShowLinkDialog(false);
    setLinkUrl("");
  };

  const addImage = () => {
    const src = imageUrl.trim();
    if (src) {
      editor.chain().focus().setImage({ src }).run();
    }
    setImageUrl("");
    setShowImageDialog(false);
  };

  const blockValue = [1, 2, 3, 4].find((l) =>
    editor.isActive("heading", { level: l })
  );

  const T = ({
    active,
    onClick,
    label,
    children,
  }: {
    active: boolean;
    onClick: () => void;
    label: string;
    children: React.ReactNode;
  }) => (
    <Toggle
      size="sm"
      pressed={active}
      onPressedChange={onClick}
      aria-label={label}
      // keep focus in the editor so the selection isn't lost
      onMouseDown={(e) => e.preventDefault()}
    >
      {children}
    </Toggle>
  );

  return (
    <div className={`bg-gray-100 p-4 ${variant === "default" ? "lg:p-8" : ""} text-zinc-900`}>
      <div className={`mx-auto ${variant === "default" ? "max-w-[21cm]" : "max-w-full"}`}>
        {isEditable && (
          <div className="sticky top-0 z-10 mb-4 rounded-lg border bg-white shadow-sm">
            <div className="flex flex-wrap items-center gap-1 border-b p-2">
              <Select
                value={blockValue ? `h${blockValue}` : "p"}
                onValueChange={(value) => {
                  if (value === "p") editor.chain().focus().setParagraph().run();
                  else
                    editor
                      .chain()
                      .focus()
                      .setHeading({ level: Number(value[1]) as 1 | 2 | 3 | 4 })
                      .run();
                }}
              >
                <SelectTrigger className="w-[120px]">
                  <SelectValue placeholder="Style" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="p">Paragraph</SelectItem>
                  <SelectItem value="h2">Heading 2</SelectItem>
                  <SelectItem value="h3">Heading 3</SelectItem>
                  <SelectItem value="h4">Heading 4</SelectItem>
                </SelectContent>
              </Select>

              <T label="Bold" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
                <Bold className="h-4 w-4" />
              </T>
              <T label="Italic" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
                <Italic className="h-4 w-4" />
              </T>
              <T label="Strikethrough" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}>
                <Strikethrough className="h-4 w-4" />
              </T>
              <T label="Subscript" active={editor.isActive("subscript")} onClick={() => editor.chain().focus().toggleSubscript().run()}>
                <SubscriptIcon className="h-4 w-4" />
              </T>
              <T label="Superscript" active={editor.isActive("superscript")} onClick={() => editor.chain().focus().toggleSuperscript().run()}>
                <SuperscriptIcon className="h-4 w-4" />
              </T>

              <T label="Align left" active={editor.isActive({ textAlign: "left" })} onClick={() => editor.chain().focus().setTextAlign("left").run()}>
                <AlignLeft className="h-4 w-4" />
              </T>
              <T label="Align center" active={editor.isActive({ textAlign: "center" })} onClick={() => editor.chain().focus().setTextAlign("center").run()}>
                <AlignCenter className="h-4 w-4" />
              </T>
              <T label="Align right" active={editor.isActive({ textAlign: "right" })} onClick={() => editor.chain().focus().setTextAlign("right").run()}>
                <AlignRight className="h-4 w-4" />
              </T>

              <T label="Bullet list" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
                <List className="h-4 w-4" />
              </T>
              <T label="Numbered list" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
                <ListOrdered className="h-4 w-4" />
              </T>
              <T label="Blockquote" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
                <Quote className="h-4 w-4" />
              </T>
              <T label="Code block" active={editor.isActive("codeBlock")} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
                <Code className="h-4 w-4" />
              </T>

              <Button variant="ghost" size="sm" aria-label="Insert image" onMouseDown={(e) => e.preventDefault()} onClick={() => setShowImageDialog(true)}>
                <ImageIcon className="h-4 w-4" />
              </Button>
              <Button variant={editor.isActive("link") ? "secondary" : "ghost"} size="sm" aria-label="Insert link" onMouseDown={(e) => e.preventDefault()} onClick={openLinkDialog}>
                <LinkIcon className="h-4 w-4" />
              </Button>

              <Button variant="ghost" size="sm" aria-label="Undo" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()}>
                <Undo className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" aria-label="Redo" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()}>
                <Redo className="h-4 w-4" />
              </Button>

              <Button variant="outline" size="sm" className="ml-auto bg-white" onClick={() => setShowPreview(true)}>
                <Eye className="mr-2 h-4 w-4" />
                Preview
              </Button>
            </div>
          </div>
        )}

        <EditorContent editor={editor} />

        <div className="mt-2 text-sm text-muted-foreground">
          {editor.storage.characterCount.words()} words
        </div>
      </div>

      {isEditable && (
        <BubbleMenu
          editor={editor}
          tippyOptions={{ duration: 100 }}
          className="flex items-center gap-1 rounded-md border bg-white p-1 shadow-md"
        >
          <Button variant={editor.isActive("bold") ? "secondary" : "ghost"} size="sm" onClick={() => editor.chain().focus().toggleBold().run()}>
            <Bold className="h-4 w-4" />
          </Button>
          <Button variant={editor.isActive("italic") ? "secondary" : "ghost"} size="sm" onClick={() => editor.chain().focus().toggleItalic().run()}>
            <Italic className="h-4 w-4" />
          </Button>
          <Button variant={editor.isActive("link") ? "secondary" : "ghost"} size="sm" onClick={openLinkDialog}>
            <LinkIcon className="h-4 w-4" />
          </Button>
          {editor.isActive("link") && (
            <Button variant="ghost" size="sm" onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}>
              <Unlink className="h-4 w-4" />
            </Button>
          )}
        </BubbleMenu>
      )}

      {/* Link dialog (single instance, shared by toolbar + bubble menu) */}
      <Dialog open={showLinkDialog} onOpenChange={setShowLinkDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert Link</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-4 items-center gap-4 py-4">
            <Label htmlFor="link-url" className="text-right">URL</Label>
            <Input
              id="link-url"
              autoFocus
              placeholder="https://example.com"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), applyLink())}
              className="col-span-3"
            />
          </div>
          <Button onClick={applyLink}>{linkUrl ? "Set Link" : "Remove Link"}</Button>
        </DialogContent>
      </Dialog>

      {/* Image dialog */}
      <Dialog open={showImageDialog} onOpenChange={setShowImageDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert Image</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-4 items-center gap-4 py-4">
            <Label htmlFor="image-url" className="text-right">Image URL</Label>
            <Input
              id="image-url"
              autoFocus
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addImage())}
              className="col-span-3"
            />
          </div>
          <Button onClick={addImage}>Insert Image</Button>
        </DialogContent>
      </Dialog>

      {/* Preview dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-h-[80vh] w-full max-w-[21cm] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Preview</DialogTitle>
          </DialogHeader>
          <div
            className="prose max-w-none"
            dangerouslySetInnerHTML={{ __html: editor.getHTML() }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}