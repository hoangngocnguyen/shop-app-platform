"use client";

import { FolderTree, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PostStatus, type PostStatus as PostStatusType, type TopicResponse } from "../types";

const STATUS_LABELS: Record<PostStatus, string> = {
  [PostStatus.DRAFT]: "Bản nháp",
  [PostStatus.PENDING]: "Chờ duyệt",
  [PostStatus.PUBLISHED]: "Đã xuất bản",
  [PostStatus.ARCHIVED]: "Đã lưu trữ",
};

interface Props {
  total: number;
  topics: TopicResponse[];
  searchInput: string;
  statusFilter: PostStatusType | "ALL";
  topicFilter: string;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: PostStatusType | "ALL") => void;
  onTopicChange: (value: string) => void;
  onCreate: () => void;
  onOpenTopics: () => void;
}

export function PostsToolbar({
  total,
  topics,
  searchInput,
  statusFilter,
  topicFilter,
  onSearchChange,
  onStatusChange,
  onTopicChange,
  onCreate,
  onOpenTopics,
}: Props) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      {/* Trái: Tìm kiếm & Bộ lọc */}
      <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <div className="relative w-full sm:min-w-[240px] sm:max-w-sm sm:flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
          <input
            value={searchInput}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={`Tìm trong ${total} bài viết...`}
            aria-label="Tìm bài viết"
            className="h-10 w-full rounded-xl border border-surface-border bg-surface-card pl-10 pr-3.5 text-sm outline-none transition-colors focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
          <select
            value={statusFilter}
            onChange={(event) => onStatusChange(event.target.value as PostStatusType | "ALL")}
            aria-label="Lọc theo trạng thái"
            className="h-10 w-full min-w-0 rounded-xl border border-surface-border bg-surface-card px-3 text-sm outline-none transition-colors focus:border-primary sm:w-auto sm:px-3.5"
          >
            <option value="ALL">Tất cả trạng thái</option>
            {Object.values(PostStatus).map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>

          <select
            value={topicFilter}
            onChange={(event) => onTopicChange(event.target.value)}
            aria-label="Lọc theo danh mục"
            className="h-10 w-full min-w-0 rounded-xl border border-surface-border bg-surface-card px-3 text-sm outline-none transition-colors focus:border-primary sm:w-auto sm:px-3.5"
          >
            <option value="">Tất cả danh mục</option>
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Phải: Các nút thao tác */}
      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:shrink-0 sm:items-center">
        <Button variant="outline" onClick={onOpenTopics} className="h-10 w-full justify-center px-3.5 sm:w-auto sm:px-4">
          <FolderTree className="size-4 shrink-0" />
          <span>Danh mục</span>
        </Button>
        <Button onClick={onCreate} className="h-10 w-full justify-center px-3.5 sm:w-auto sm:px-4">
          <Plus className="size-4 shrink-0" />
          <span>Tạo bài viết</span>
        </Button>
      </div>
    </div>
  );
}