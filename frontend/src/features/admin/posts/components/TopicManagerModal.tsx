"use client";

import React, { useMemo, useRef, useState } from "react";
import { Check, Edit2, FolderTree, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "@/common/stores/useToastStore";
import { confirm } from "@/common/stores/useConfirmStore";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAdminPostStore } from "../stores";
import type { TopicResponse } from "../types";

function toSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, (letter) => (letter === "đ" ? "d" : "D"))
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function TopicManagerModal({ isOpen, onClose }: Props) {
  const { topics, isSubmitting, createTopic, updateTopic, deleteTopic } = useAdminPostStore();
  const [editingTopic, setEditingTopic] = useState<TopicResponse | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [filterQuery, setFilterQuery] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);

  const filteredTopics = useMemo(() => {
    const keyword = filterQuery.trim().toLowerCase();
    if (!keyword) return topics;
    return topics.filter(
      (topic) =>
        topic.name.toLowerCase().includes(keyword) ||
        topic.slug.toLowerCase().includes(keyword)
    );
  }, [topics, filterQuery]);

  if (!isOpen) return null;

  const handleStartEdit = (topic: TopicResponse) => {
    setEditingTopic(topic);
    setName(topic.name);
    setSlug(topic.slug);
    requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  };

  const handleCancelEdit = () => {
    setEditingTopic(null);
    setName("");
    setSlug("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Vui lòng nhập tên danh mục");
      return;
    }
    const finalSlug = slug.trim() || toSlug(name);
    if (!finalSlug) {
      toast.error("Vui lòng nhập slug hợp lệ");
      return;
    }

    if (editingTopic) {
      const res = await updateTopic(editingTopic.id, {
        name: name.trim(),
        slug: finalSlug,
      });
      if (res) {
        toast.success("Cập nhật danh mục thành công");
        handleCancelEdit();
      }
    } else {
      const res = await createTopic({
        name: name.trim(),
        slug: finalSlug,
      });
      if (res) {
        toast.success("Thêm danh mục mới thành công");
        handleCancelEdit();
      }
    }
  };

  const handleDelete = async (topic: TopicResponse) => {
    const accepted = await confirm({
      title: "Xóa danh mục bài viết",
      message: `Bạn có chắc muốn xóa danh mục “${topic.name}”? Các bài viết thuộc danh mục này sẽ chuyển về chưa phân loại.`,
      confirmText: "Xóa danh mục",
      variant: "danger",
    });

    if (!accepted) return;

    const ok = await deleteTopic(topic.id);
    if (ok) {
      toast.success("Đã xóa danh mục bài viết");
      if (editingTopic?.id === topic.id) handleCancelEdit();
    }
  };

  return (
    <Modal
      isOpen
      onClose={isSubmitting ? () => undefined : onClose}
      title="Quản lý danh mục bài viết"
      maxWidth="2xl"
    >
      <div className="space-y-5">
        {/* Form thêm / sửa danh mục */}
        <form
          onSubmit={handleSubmit}
          className={`rounded-2xl border p-4 transition-colors sm:p-5 ${
            editingTopic
              ? "border-primary/40 bg-primary-light/10"
              : "border-surface-border bg-surface-bg"
          }`}
        >
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`size-2 shrink-0 rounded-full ${
                  editingTopic ? "bg-primary" : "bg-text-muted"
                }`}
              />
              <h3 className="truncate text-sm font-bold text-text-main">
                {editingTopic ? `Đang sửa: ${editingTopic.name}` : "Thêm danh mục mới"}
              </h3>
            </div>

            {editingTopic && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-text-sub transition hover:bg-surface-hover hover:text-text-main"
              >
                <X className="size-3.5" /> Hủy sửa
              </button>
            )}
          </div>

          {/* 2 cột đồng bộ chiều cao */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              ref={nameInputRef}
              label="Tên danh mục"
              placeholder="Ví dụ: Tin công nghệ"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!editingTopic && (!slug || slug === toSlug(name))) {
                  setSlug(toSlug(e.target.value));
                }
              }}
            />

            <Input
              label="Slug SEO"
              placeholder="tin-cong-nghe"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="font-mono"
            />
          </div>

          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {editingTopic && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCancelEdit}
                className="w-full justify-center sm:w-auto"
              >
                Hủy
              </Button>
            )}
            <Button
              type="submit"
              size="sm"
              isLoading={isSubmitting}
              className="w-full justify-center sm:w-auto"
            >
              {editingTopic ? <Check className="size-4" /> : <Plus className="size-4" />}
              {editingTopic ? "Lưu thay đổi" : "Thêm danh mục"}
            </Button>
          </div>
        </form>

        {/* Danh sách danh mục */}
        <div className="space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <FolderTree className="size-4 text-primary" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-text-sub">
                Danh sách danh mục ({topics.length})
              </h4>
            </div>

            {topics.length > 5 && (
              <div className="relative w-full sm:w-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-text-muted" />
                <input
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  placeholder="Lọc nhanh tên hoặc slug..."
                  className="h-8.5 w-full rounded-xl border border-surface-border bg-surface-card pl-8.5 pr-3 text-xs outline-none transition-colors focus:border-primary"
                />
              </div>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-surface-border bg-surface-card">
            <div className="max-h-[300px] divide-y divide-surface-border overflow-y-auto sm:max-h-[340px]">
              {filteredTopics.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-text-muted">
                  {topics.length === 0
                    ? "Chưa có danh mục nào. Hãy tạo danh mục đầu tiên ở trên."
                    : "Không tìm thấy danh mục phù hợp."}
                </div>
              ) : (
                filteredTopics.map((topic) => {
                  const isEditing = editingTopic?.id === topic.id;
                  return (
                    <div
                      key={topic.id}
                      className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                        isEditing ? "bg-primary-light/20" : "hover:bg-surface-hover/50"
                      }`}
                    >
                      {/* Mobile xếp dọc 2 dòng, Tablet/PC xếp ngang gọn gàng */}
                      <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-2.5">
                        <p className="truncate text-sm font-semibold text-text-main">
                          {topic.name}
                        </p>
                        <span className="mt-0.5 inline-block max-w-full truncate rounded-md bg-surface-bg px-2 py-0.5 font-mono text-[11px] text-text-muted sm:mt-0 sm:shrink-0">
                          /{topic.slug}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(topic)}
                          disabled={isSubmitting}
                          aria-label={`Sửa ${topic.name}`}
                          title="Chỉnh sửa danh mục"
                          className={`rounded-lg border p-2 transition disabled:opacity-50 ${
                            isEditing
                              ? "border-primary bg-primary text-white"
                              : "border-surface-border bg-surface-card text-text-sub hover:bg-surface-hover hover:text-primary"
                          }`}
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(topic)}
                          disabled={isSubmitting}
                          aria-label={`Xóa ${topic.name}`}
                          title="Xóa danh mục"
                          className="rounded-lg bg-status-error-bg p-2 text-status-error transition hover:bg-status-error hover:text-white disabled:opacity-50"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-surface-border pt-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="w-full justify-center sm:w-auto"
          >
            Đóng
          </Button>
        </div>
      </div>
    </Modal>
  );
}