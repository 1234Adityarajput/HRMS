"use client";

import { useEffect, useState } from "react";
import { Check, Trash2, X } from "lucide-react";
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

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const [dashRes, empRes, compRes, certRes] = await Promise.all([
      fetchDocumentsDashboard(),
      fetchEmployeeDocuments(),
      fetchCompanyDocuments(),
      fetchIssuedCertificates(),
    ]);
    if (!empRes.success) {
      setError(empRes.error.message);
      setLoading(false);
      return;
    }
    setEmpDocs(empRes.data);
    if (dashRes.success) setDashboard(dashRes.data);
    if (compRes.success) setCompanyDocs(compRes.data);
    if (certRes.success) setCerts(certRes.data);
    setLoading(false);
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

  const handleAck = async (id: string) => {
    const res = await acknowledgeCompanyDocument(id);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Employee Documents ({empDocs.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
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
                          const res = await fetch(`/api/documents/${d.id}`, {
                            method: "DELETE",
                            credentials: "include",
                          });
                          if (res.ok) await loadData();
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
                  {c.requiresAck && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleAck(c.id)}
                    >
                      Acknowledge
                    </Button>
                  )}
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
    </div>
  );
}
