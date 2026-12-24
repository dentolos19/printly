import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLinkIcon, FlagIcon, Trash2Icon } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { Page, PageHeader } from "#/components/page";
import { Pagination } from "#/components/pagination";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardContent } from "#/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { Field, FieldGroup, FieldLabel, FieldTitle } from "#/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Skeleton } from "#/components/ui/skeleton";
import { Textarea } from "#/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import {
  type AdminReportResponse,
  ReportReasonLabels,
  ReportStatus,
  ReportStatusLabels,
  ReportType,
  ReportTypeLabels,
} from "#/lib/server/community";

const statusColors: Record<ReportStatus, string> = {
  [ReportStatus.Pending]: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300",
  [ReportStatus.Reviewed]: "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300",
  [ReportStatus.Resolved]: "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300",
  [ReportStatus.Dismissed]: "bg-muted text-foreground",
};

export const Route = createFileRoute("/admin/reports")({
  component: AdminReportsPage,
  head: () => pageHead("Reports"),
});

function Filter({
  labels,
  name,
  onChange,
  value,
}: {
  labels: Record<number, string>;
  name: string;
  onChange: (value: number | undefined) => void;
  value: number | undefined;
}) {
  return (
    <Select
      onValueChange={(next) => onChange(next === "all" ? undefined : Number(next))}
      value={value === undefined ? "all" : String(value)}
    >
      <SelectTrigger aria-label={name} className="min-w-36 flex-1 sm:flex-none">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value="all">All {name === "Status" ? "Statuses" : "Types"}</SelectItem>
          {Object.entries(labels).map(([key, label]) => (
            <SelectItem key={key} value={key}>
              {label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

function ReportedLink({ report }: { report: AdminReportResponse }) {
  if (report.postId)
    return (
      <Button asChild size="sm" variant="outline">
        <Link search={{ post: report.postId }} to="/community">
          <ExternalLinkIcon data-icon="inline-start" />
          View Post
        </Link>
      </Button>
    );

  return (
    report.reportType === ReportType.User &&
    report.reportedUserId && (
      <Button asChild size="sm" variant="outline">
        <Link params={{ userId: report.reportedUserId }} to="/user/$userId">
          <ExternalLinkIcon data-icon="inline-start" />
          View Profile
        </Link>
      </Button>
    )
  );
}

/** Shows what was reported as plain text, or says that it is gone. */
function ReportedItem({ report }: { report: AdminReportResponse }) {
  const kind = ReportTypeLabels[report.reportType].toLowerCase();

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-muted p-4">
      {report.reportedUserId && (
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <Link
            className="rounded-sm font-medium wrap-anywhere underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            params={{ userId: report.reportedUserId }}
            to="/user/$userId"
          >
            {report.reportedUserName}
          </Link>
          <span className="wrap-anywhere text-muted-foreground">{report.reportedUserEmail}</span>
        </p>
      )}
      {report.reportedContent && (
        <blockquote className="text-base leading-relaxed wrap-anywhere whitespace-pre-wrap">
          {report.reportedContent}
        </blockquote>
      )}
      {report.isDeleted && <p className="text-sm text-muted-foreground">This {kind} was deleted.</p>}
      {report.commentId && !report.postId && (
        <p className="text-sm text-muted-foreground">The post it is on was deleted.</p>
      )}
    </div>
  );
}

function Detail({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere whitespace-pre-wrap">{children}</dd>
    </div>
  );
}

function AdminReportsPage() {
  const { api } = useServer();
  const [reports, setReports] = useState<AdminReportResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [status, setStatus] = useState<ReportStatus | undefined>();
  const [type, setType] = useState<ReportType | undefined>();

  const [selected, setSelected] = useState<AdminReportResponse | null>(null);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [nextStatus, setNextStatus] = useState<ReportStatus>(ReportStatus.Pending);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadReports = useCallback(async () => {
    try {
      const data = await api.community.getAllReports({ page, pageSize: 20, status, type });
      setReports(data.reports);
      setTotalPages(data.totalPages);
      setTotalCount(data.totalCount);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load reports");
    } finally {
      setLoading(false);
    }
  }, [api.community, page, status, type]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const openUpdate = (report: AdminReportResponse) => {
    setSelected(report);
    setNextStatus(report.status);
    setNotes(report.adminNotes ?? "");
    setUpdateOpen(true);
  };

  const handleUpdate = async () => {
    if (!selected) return;

    setSaving(true);
    try {
      await api.community.updateReportStatus(selected.id, {
        adminNotes: notes.trim() || undefined,
        status: nextStatus,
      });
      toast.success("Report updated");
      setUpdateOpen(false);
      loadReports();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update report");
    } finally {
      setSaving(false);
    }
  };

  const content = selected?.commentId ? "Comment" : "Post";
  const handleDelete = async () => {
    if (!selected) return;

    try {
      if (selected.commentId) await api.community.deleteCommentAsAdmin(selected.commentId);
      else if (selected.postId) await api.community.deletePost(selected.postId);
      toast.success(`${content} deleted`, { description: "Update the report once you are done with it." });
      loadReports();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Failed to delete the ${content.toLowerCase()}`);
    }
  };

  return (
    <Page width="medium">
      <PageHeader
        actions={
          <div className="flex w-full gap-2">
            <Filter
              labels={ReportStatusLabels}
              name="Status"
              onChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
              value={status}
            />
            <Filter
              labels={ReportTypeLabels}
              name="Type"
              onChange={(value) => {
                setType(value);
                setPage(1);
              }}
              value={type}
            />
          </div>
        }
        description={loading ? "Loading…" : `${totalCount} ${totalCount === 1 ? "report" : "reports"}`}
        title="Reports"
      />

      {loading ? (
        <div aria-busy className="flex flex-col gap-4">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      ) : reports.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FlagIcon />
            </EmptyMedia>
            <EmptyTitle>No Reports</EmptyTitle>
            <EmptyDescription>
              {status === undefined && type === undefined
                ? "Posts, comments, and people that members report show up here."
                : "No reports match these filters."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-4">
          {reports.map((report) => (
            <li key={report.id}>
              <Card>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-medium">
                      {ReportTypeLabels[report.reportType]}: {ReportReasonLabels[report.reason]}
                    </h2>
                    <Badge className={statusColors[report.status]}>{ReportStatusLabels[report.status]}</Badge>
                  </div>
                  <ReportedItem report={report} />
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Detail label="Reported By">{report.reporterName}</Detail>
                    <Detail label="Reported">{new Date(report.createdAt).toLocaleString()}</Detail>
                    {report.reviewedAt && (
                      <Detail label="Reviewed">{new Date(report.reviewedAt).toLocaleString()}</Detail>
                    )}
                    {report.description && <Detail label="Description">{report.description}</Detail>}
                    {report.adminNotes && <Detail label="Staff Notes">{report.adminNotes}</Detail>}
                  </dl>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => openUpdate(report)} size="sm">
                      Update Status
                    </Button>
                    <ReportedLink report={report} />
                    {(report.postId || report.commentId) && (
                      <Button
                        onClick={() => {
                          setSelected(report);
                          setDeleteOpen(true);
                        }}
                        size="sm"
                        variant="outline"
                      >
                        <Trash2Icon data-icon="inline-start" />
                        Delete {report.commentId ? "Comment" : "Post"}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Pagination onPageChange={setPage} page={page} totalPages={totalPages} />

      <Dialog onOpenChange={setUpdateOpen} open={updateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Report</DialogTitle>
            <DialogDescription>
              {selected && `${ReportTypeLabels[selected.reportType]}: ${ReportReasonLabels[selected.reason]}`}
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldTitle id="report-status">Status</FieldTitle>
              <ToggleGroup
                aria-labelledby="report-status"
                className="grid w-full grid-cols-2"
                onValueChange={(value) => value && setNextStatus(Number(value) as ReportStatus)}
                spacing={2}
                type="single"
                value={String(nextStatus)}
                variant="outline"
              >
                {Object.entries(ReportStatusLabels).map(([value, label]) => (
                  <ToggleGroupItem key={value} value={value}>
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>
            <Field>
              <FieldLabel htmlFor="report-notes">Staff Notes (Optional)</FieldLabel>
              <Textarea
                id="report-notes"
                maxLength={1000}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                value={notes}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button onClick={() => setUpdateOpen(false)} variant="outline">
              Cancel
            </Button>
            <Button disabled={saving} onClick={handleUpdate}>
              {saving ? "Saving…" : "Update Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        action={`Delete ${content}`}
        description={
          selected?.commentId
            ? "This deletes the comment and its replies for everyone. This cannot be undone."
            : "The post disappears for everyone, including its author."
        }
        onConfirm={handleDelete}
        onOpenChange={setDeleteOpen}
        open={deleteOpen}
        title={`Delete This ${content}?`}
      />
    </Page>
  );
}
