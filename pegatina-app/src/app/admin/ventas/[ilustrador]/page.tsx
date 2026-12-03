import { redirect } from "next/navigation";

export default async function VentasIlustradorRedirect({ params, searchParams }: {
  params: Promise<{ ilustrador: string }>;
  searchParams: Promise<{ pagina?: string | string[] }>;
}) {
  const { ilustrador } = await params;
  const { pagina } = await searchParams;
  const query = new URLSearchParams({ ilustrador });
  if (typeof pagina === "string") query.set("pagina", pagina);
  redirect(`/admin/ventas?${query}`);
}
