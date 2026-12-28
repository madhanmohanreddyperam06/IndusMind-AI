import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Layers, Lock, Network } from "lucide-react";
import {
  RolePortalConfig,
  getAccessiblePortalsForUser,
  getPortalBySlug,
} from "../config/rolePortals";
import { useAuth } from "../context/useAuth";
import { PortalBreadcrumbs } from "./PortalBreadcrumbs";
import RoleVisualShowcase from "./RoleVisualShowcase";

interface PortalShellProps {
  portal: RolePortalConfig;
  children: React.ReactNode;
  headerBadge?: string;
}

export const PortalShell: React.FC<PortalShellProps> = ({
  portal,
  children,
  headerBadge,
}) => {
  const navigate = useNavigate();
  const { user, roles, permissions, hasPermission, hasAnyPermission } =
    useAuth();
  const accessiblePortals = getAccessiblePortalsForUser(
    roles,
    Boolean(user?.is_superuser),
  );
  const isMultiplePortals = accessiblePortals.length > 1;
  const isSuper =
    roles.includes("Super Administrator") || Boolean(user?.is_superuser);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <PortalBreadcrumbs
          items={[
            { label: "Role Ecosystem", to: "/portals" },
            {
              label: `${portal.code} / ${portal.shortTitle}`,
              to: portal.portalPath,
              current: true,
            },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          {isMultiplePortals && (
            <label className="inline-flex items-center gap-2 text-xs text-gray-600">
              <span className="font-medium">Portal:</span>
              <select
                aria-label="Switch active role portal"
                value={portal.portalPath}
                onChange={(e) => navigate(e.target.value)}
                className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white"
              >
                {accessiblePortals.map((item) => (
                  <option key={item.slug} value={item.portalPath}>
                    {item.code} — {item.roleName}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Link
            to="/portals"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50 transition-colors"
          >
            <Network className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ecosystem Map</span>
          </Link>
        </div>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 p-6 lg:p-8">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wider bg-gray-900 text-white">
                Role {portal.code} &middot; {portal.roleName}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-gray-100 text-gray-700 border border-gray-200">
                {portal.lifecycleStage}
              </span>
              {headerBadge && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-gray-100 text-gray-800 border border-gray-300">
                  {headerBadge}
                </span>
              )}
              {!roles.includes(portal.roleName) && isSuper && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-medium border border-gray-400 text-gray-900">
                  Super Admin Oversight View
                </span>
              )}
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900">
                {portal.portalTitle}
              </h1>
              <p className="mt-1.5 text-sm text-gray-600 max-w-2xl leading-relaxed">
                Signed in as{" "}
                <strong className="font-semibold text-gray-900">
                  {user?.full_name || "User"}
                </strong>
                . {portal.tagline}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {portal.scopes.map((scope) => (
                <span
                  key={scope}
                  className="px-2.5 py-1 rounded-md text-xs font-medium bg-gray-50 text-gray-700 border border-gray-200"
                >
                  {scope}
                </span>
              ))}
              <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-gray-50 text-gray-600 border border-gray-200">
                {permissions.includes("*")
                  ? "42/42 capabilities active"
                  : `${permissions.length} granted permissions`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {portal.primaryActions
                .filter(
                  (action) =>
                    !action.requiredPermission ||
                    hasPermission(action.requiredPermission),
                )
                .map((action) => (
                  <Link
                    key={action.path}
                    to={action.path}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                      action.variant === "primary"
                        ? "bg-gray-900 text-white hover:bg-gray-800"
                        : "border border-gray-300 bg-white text-gray-800 hover:bg-gray-50"
                    }`}
                  >
                    <span>{action.label}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ))}
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center">
            <div className="w-full max-w-[260px] rounded-xl border border-gray-200 bg-gray-50 p-3">
              <RoleVisualShowcase roleCode={portal.code} isActive />
            </div>
          </div>
        </div>
      </section>

      {children}

      <section aria-labelledby="portal-features-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2
              id="portal-features-heading"
              className="text-lg font-semibold tracking-tight text-gray-900"
            >
              {portal.roleName} Functionalities &amp; Modules
            </h2>
            <p className="text-xs text-gray-500">
              Workspaces directly aligned with this role&apos;s functional
              responsibilities and authorization scope.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{portal.features.length} Modules</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {portal.features.map((feature) => {
            const permitted =
              (!feature.requiredPermission ||
                hasPermission(feature.requiredPermission)) &&
              (!feature.anyPermission ||
                hasAnyPermission(feature.anyPermission));

            return (
              <div
                key={feature.id}
                className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col justify-between gap-4 shadow-sm hover:border-gray-400 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-gray-100 text-gray-800 border border-gray-200">
                      {feature.badge}
                    </span>
                    {!permitted && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Permission gated
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-gray-900">
                    {feature.title}
                  </h3>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {feature.description}
                  </p>
                </div>

                {permitted ? (
                  <Link
                    to={feature.path}
                    className="inline-flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-900 hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors"
                  >
                    <span>{feature.actionLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-500">
                    Requires `
                    {feature.requiredPermission ||
                      feature.anyPermission?.join(" / ")}
                    `
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section
        aria-labelledby="portal-interlinks-heading"
        className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4 shadow-sm"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-gray-200 pb-4">
          <div>
            <h2
              id="portal-interlinks-heading"
              className="text-lg font-semibold tracking-tight text-gray-900"
            >
              Cross-Role Interlinks &amp; Ecosystem Handoffs
            </h2>
            <p className="text-xs text-gray-500">
              How {portal.roleName} collaborates upstream and downstream across
              other IndusMind AI role portals.
            </p>
          </div>
          <Link
            to="/portals"
            className="inline-flex items-center gap-1 text-xs font-semibold text-gray-900 hover:underline self-start sm:self-auto"
          >
            <span>Inspect Full 6-Role Matrix</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {portal.interlinks.map((linkItem) => {
            const targetConfig = getPortalBySlug(linkItem.targetSlug);
            const canOpenTargetPortal =
              isSuper || roles.includes(linkItem.targetRole);
            const canOpenSharedRoute =
              !linkItem.requiredPermission ||
              hasPermission(linkItem.requiredPermission);

            return (
              <article
                key={linkItem.targetSlug}
                className="rounded-xl border border-gray-200 bg-gray-50 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                      {linkItem.direction} &rarr; Role {targetConfig?.code}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-gray-200 text-[11px] font-semibold text-gray-900">
                      {linkItem.targetRole}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-gray-900">
                    {linkItem.relation}
                  </h3>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {linkItem.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-200">
                  {canOpenSharedRoute && (
                    <Link
                      to={linkItem.sharedRoutePath}
                      className="inline-flex items-center gap-1 rounded-md bg-white border border-gray-300 px-2.5 py-1.5 text-xs font-semibold text-gray-900 hover:bg-gray-100"
                    >
                      <span>{linkItem.sharedRouteLabel}</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  )}
                  {canOpenTargetPortal && targetConfig ? (
                    <Link
                      to={targetConfig.portalPath}
                      className="inline-flex items-center gap-1 rounded-md bg-gray-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
                    >
                      <span>Open {targetConfig.shortTitle}</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  ) : (
                    <Link
                      to={`/portals?focus=${linkItem.targetSlug}`}
                      className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
                    >
                      <span>View {targetConfig?.shortTitle}</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
