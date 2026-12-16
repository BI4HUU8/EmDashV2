// schema.org JSON-LD built only from data the site owner already edits in the
// admin (site settings, the top bar contacts, social links, products and
// categories), so it needs no SEO knowledge and follows any re-branding.

type JsonLd = Record<string, unknown>;

export interface Crumb {
	name: string;
	/** Site-relative path or absolute URL. Omit for the current page. */
	path?: string;
}

/** BreadcrumbList for a trail such as Головна › Категорія › Товар. */
export function breadcrumbList(crumbs: Crumb[], siteUrl: string): JsonLd | null {
	const items = crumbs.filter((crumb) => crumb.name?.trim());
	if (items.length < 2) return null;
	return {
		"@type": "BreadcrumbList",
		itemListElement: items.map((crumb, index) => ({
			"@type": "ListItem",
			position: index + 1,
			name: crumb.name.trim(),
			item: crumb.path ? new URL(crumb.path, siteUrl).href : undefined,
		})),
	};
}

export interface OrganizationInput {
	siteUrl: string;
	name: string;
	description?: string;
	logoUrl?: string | null;
	phone?: string | null;
	email?: string | null;
	address?: string | null;
	sameAs?: string[];
}

/**
 * Organization for the home page (EmDash already emits WebSite). With an address it becomes a
 * Store (a LocalBusiness), which search engines show with the contacts.
 */
export function organizationGraph(input: OrganizationInput): JsonLd[] {
	const orgId = `${input.siteUrl}/#organization`;
	const address = input.address?.trim();
	const organization: JsonLd = {
		"@type": address ? "Store" : "Organization",
		"@id": orgId,
		name: input.name,
		url: `${input.siteUrl}/`,
		description: input.description || undefined,
		logo: input.logoUrl ? new URL(input.logoUrl, input.siteUrl).href : undefined,
		image: input.logoUrl ? new URL(input.logoUrl, input.siteUrl).href : undefined,
		telephone: input.phone || undefined,
		email: input.email || undefined,
		address: address ? { "@type": "PostalAddress", streetAddress: address } : undefined,
		sameAs: input.sameAs?.length ? input.sameAs : undefined,
	};
	return [organization];
}

/** One JSON-LD document from several nodes, safe to inline in a <script>. */
export function toJsonLd(nodes: (JsonLd | null | undefined)[]): string | null {
	const graph = nodes.filter((node): node is JsonLd => !!node).map((node) => {
		const { "@context": _context, ...rest } = node;
		return rest;
	});
	if (graph.length === 0) return null;
	return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(
		/</g,
		"\\u003c",
	);
}
