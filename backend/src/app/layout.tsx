import * as React from "react";

export const metadata = {
  title: "Enterprise HRMS Backend API",
  description: "API & Authentication Service for Enterprise HRMS",
};

export default function BackendRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
