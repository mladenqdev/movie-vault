import TopBar from "../components/TopBar";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div>
      <TopBar />

      <main className="pt-16">{children}</main>
    </div>
  );
}
