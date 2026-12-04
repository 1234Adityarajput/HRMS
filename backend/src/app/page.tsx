export default function BackendIndexPage() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2rem" }}>
      <h1>Enterprise HRMS Backend Service</h1>
      <p>
        API service is active. Inspect health status at{" "}
        <a href="/api/health">/api/health</a>.
      </p>
    </main>
  );
}
