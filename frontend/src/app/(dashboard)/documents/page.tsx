"use client";

import { useEffect, useState } from "react";
import { Check, Download, Eye, Printer, Trash2, Upload, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportButtons } from "@/components/shared/ExportButtons";
import {
  acknowledgeCompanyDocument,
  fetchCompanyDocuments,
  fetchDocumentsDashboard,
  fetchEmployeeDocuments,
  fetchIssuedCertificates,
  verifyEmployeeDocument,
} from "@/services/hrms.service";
import type {
  CompanyDocumentItem,
  DocumentsDashboardData,
  EmployeeDocumentItem,
  IssuedCertificateItem,
} from "@/types/hrms";

export default function DocumentsPage() {
  const [dashboard, setDashboard] = useState<DocumentsDashboardData | null>(
    null
  );
  const [empDocs, setEmpDocs] = useState<EmployeeDocumentItem[]>([]);
  const [companyDocs, setCompanyDocs] = useState<CompanyDocumentItem[]>([]);
  const [certs, setCerts] = useState<IssuedCertificateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState("Identity Proof");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  const [companyTitle, setCompanyTitle] = useState("");
  const [companyCategory, setCompanyCategory] = useState("HR Policy");
  const [companyFile, setCompanyFile] = useState<File | null>(null);
  const [companyError, setCompanyError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    fileUrl: string;
    fileName?: string;
  } | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, empRes, compRes, certRes] = await Promise.all([
        fetchDocumentsDashboard(),
        fetchEmployeeDocuments(),
        fetchCompanyDocuments(),
        fetchIssuedCertificates(),
      ]);
      if (!empRes.success) {
        setError(empRes.error.message);
        return;
      }
      setEmpDocs(empRes.data);
      if (dashRes.success) setDashboard(dashRes.data);
      if (compRes.success) setCompanyDocs(compRes.data);
      if (certRes.success) setCerts(certRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load documents");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleVerify = async (id: string, status: "VERIFIED" | "REJECTED") => {
    let reason: string | undefined;
    if (status === "REJECTED") {
      const input = window.prompt("Enter mandatory rejection reason:");
      if (!input || !input.trim()) return;
      reason = input.trim();
    }
    const res = await verifyEmployeeDocument(id, status, reason);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(file);
    });

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) return;
    setDocError(null);
    if (!docFile) {
      setDocError("Please choose a file (PDF, PNG, JPG) to upload.");
      return;
    }
    const dataUrl = await readFileAsDataUrl(docFile);
    const res = await fetch("/api/documents/employee", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: docTitle.trim(),
        categoryName: docCategory.trim() || "Identity Proof",
        fileName: docFile.name,
        fileUrl: dataUrl,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      setDocError(json?.error?.message ?? "Failed to upload document");
      return;
    }
    setDocTitle("");
    setDocFile(null);
    await loadData();
  };

  const handlePublishCompanyDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyTitle.trim()) return;
    setCompanyError(null);
    if (!companyFile) {
      setCompanyError("Please choose a file (PDF, PNG, JPG) to publish.");
      return;
    }
    const dataUrl = await readFileAsDataUrl(companyFile);
    const res = await fetch("/api/documents/company", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: companyTitle.trim(),
        category: companyCategory.trim() || "HR Policy",
        fileName: companyFile.name,
        fileUrl: dataUrl,
        requiresAck: true,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      setCompanyError(json?.error?.message ?? "Failed to publish company document");
      return;
    }
    setCompanyTitle("");
    setCompanyFile(null);
    await loadData();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents & Certificates"
        description="Manage employee documents, company policies, acknowledgements, and certificates."
      />
      <ExportButtons data={empDocs} filename="documents" />

      {dashboard && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Employee Documents
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.totalEmployeeDocs}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pending Verification
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.pendingVerification}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Company Policies
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.companyDocs}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Issued Certificates
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.certificates}
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Upload My Document</CardTitle>
        </CardHeader>
        <CardContent>
          {docError && (
            <p className="mb-3 text-sm text-destructive">{docError}</p>
          )}
          <form onSubmit={handleUploadDoc} className="grid gap-3 md:grid-cols-4">
            <input
              className="rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="Document Title (e.g. PAN Card)"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              required
            />
            <input
              className="rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="Category (e.g. Identity Proof)"
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value)}
            />
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              className="rounded-md border bg-background px-3 py-1.5 text-sm"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setDocFile(f);
              }}
              required
            />
            <Button type="submit" className="w-fit">
              <Upload className="mr-1.5 h-4 w-4" />
              Upload Document
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Publish Company Document / Policy</CardTitle>
        </CardHeader>
        <CardContent>
          {companyError && (
            <p className="mb-3 text-sm text-destructive">{companyError}</p>
          )}
          <form onSubmit={handlePublishCompanyDoc} className="grid gap-3 md:grid-cols-4">
            <input
              className="rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="Policy Title (e.g. Leave Policy 2026)"
              value={companyTitle}
              onChange={(e) => setCompanyTitle(e.target.value)}
              required
            />
            <input
              className="rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="Category (e.g. HR Policy)"
              value={companyCategory}
              onChange={(e) => setCompanyCategory(e.target.value)}
            />
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              className="rounded-md border bg-background px-3 py-1.5 text-sm"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setCompanyFile(f);
              }}
              required
            />
            <Button type="submit" className="w-fit">
              <Upload className="mr-1.5 h-4 w-4" />
              Publish Policy
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Employee Documents ({empDocs.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading && empDocs.length === 0 ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : empDocs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No employee documents uploaded.
              </p>
            ) : (
              <div className="divide-y">
                {empDocs.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium">{d.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {d.employee?.firstName} {d.employee?.lastName} ·{" "}
                        {d.category?.name} · {d.status}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {(d as { fileUrl?: string }).fileUrl && (
                        <Button
                          size="sm"
                          variant="ghost"
                          title="View document"
                          onClick={() =>
                            setPreviewDoc({
                              title: d.title,
                              fileUrl: (d as { fileUrl?: string }).fileUrl ?? "",
                              fileName: (d as { fileName?: string }).fileName,
                            })
                          }
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      )}
                      {d.status === "PENDING_VERIFICATION" && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => void handleVerify(d.id, "VERIFIED")}
                          >
                            <Check className="h-3 w-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => void handleVerify(d.id, "REJECTED")}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={async () => {
                          setDocError(null);
                          const res = await fetch(`/api/documents/${d.id}`, {
                            method: "DELETE",
                            credentials: "include",
                          });
                          if (res.ok) {
                            setEmpDocs((prev) => prev.filter((item) => item.id !== d.id));
                          } else {
                            const j = await res.json().catch(() => null);
                            setDocError(j?.error?.message ?? "Failed to delete document");
                          }
                        }}
                        title="Delete document"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Company Documents &amp; Certificates</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="divide-y">
              {companyDocs.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between py-2 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {c.title} (v{c.version})
                    </p>
                    <p className="text-xs text-muted-foreground">{c.category}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    {(c as { fileUrl?: string }).fileUrl && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          title="View company document"
                          onClick={() =>
                            setPreviewDoc({
                              title: c.title,
                              fileUrl: (c as { fileUrl?: string }).fileUrl ?? "",
                              fileName: (c as { fileName?: string }).fileName,
                            })
                          }
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <a
                          href={(c as { fileUrl?: string }).fileUrl}
                          download={(c as { fileName?: string }).fileName || `${c.title}.pdf`}
                          title="Download company document"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-muted"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      title="Delete company document"
                      onClick={async () => {
                        setCompanyError(null);
                        const res = await fetch(`/api/documents/company/${c.id}`, {
                          method: "DELETE",
                          credentials: "include",
                        });
                        if (res.ok) {
                          setCompanyDocs((prev) => prev.filter((item) => item.id !== c.id));
                        } else {
                          const j = await res.json().catch(() => null);
                          setCompanyError(j?.error?.message ?? "Failed to delete policy");
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="divide-y border-t pt-2">
              {certs.map((cert) => (
                <div key={cert.id} className="py-2 text-sm">
                  <p className="font-medium">{cert.certificateType}</p>
                  <p className="text-xs text-muted-foreground">
                    {cert.referenceNumber} · {cert.employee?.firstName}{" "}
                    {cert.employee?.lastName} · {cert.issueDate.slice(0, 10)}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!previewDoc} onOpenChange={(open) => !open && setPreviewDoc(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{previewDoc?.title ?? "Document Preview"}</DialogTitle>
          </DialogHeader>
          {previewDoc?.fileUrl && (
            <div className="space-y-4">
              <div className="max-h-[65vh] overflow-auto rounded-lg border bg-muted/20 p-2">
                {previewDoc.fileUrl.startsWith("data:image/") ||
                /\.(png|jpe?g|webp|gif)$/i.test(previewDoc.fileUrl) ? (
                  <img
                    src={previewDoc.fileUrl}
                    alt={previewDoc.title}
                    className="mx-auto max-h-[60vh] object-contain"
                  />
                ) : previewDoc.fileUrl.startsWith("data:application/pdf") ? (
                  <iframe
                    src={previewDoc.fileUrl}
                    title={previewDoc.title}
                    className="h-[60vh] w-full rounded"
                  />
                ) : previewDoc.fileUrl.startsWith("/storage/") ? (
                  <div className="flex h-48 flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                    <p>This record was created before real file storage was enabled.</p>
                    <p>Delete and re-upload the file to view it in the popup.</p>
                  </div>
                ) : (
                  <iframe
                    src={previewDoc.fileUrl}
                    title={previewDoc.title}
                    className="h-[60vh] w-full rounded"
                  />
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => window.print()}
                >
                  <Printer className="mr-1.5 h-4 w-4" />
                  Print
                </Button>
                <a
                  href={previewDoc.fileUrl}
                  download={previewDoc.fileName || `${previewDoc.title}.pdf`}
                  className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <Download className="mr-1.5 h-4 w-4" />
                  Download
                </a>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
