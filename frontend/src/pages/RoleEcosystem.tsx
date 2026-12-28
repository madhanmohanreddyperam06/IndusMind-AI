import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, Network } from 'lucide-react';
import { PortalBreadcrumbs } from '../components/PortalBreadcrumbs';
import RoleVisualShowcase from '../components/RoleVisualShowcase';
import {
  ROLE_PORTALS,
  getPortalBySlug,
  getPrimaryPortalForUser,
} from '../config/rolePortals';
import { useAuth } from '../context/useAuth';
import { apiService, PortalDescriptor } from '../services/api';

const RoleEcosystem: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { roles, user, hasPermission } = useAuth();
  const primaryPortal = getPrimaryPortalForUser(roles, Boolean(user?.is_superuser));

  const [livePortals, setLivePortals] = useState<PortalDescriptor[]>([]);
  const focusedSlug = searchParams.get('focus') || primaryPortal.slug;

  useEffect(() => {
    apiService
      .getPortals()
      .then((res) => setLivePortals(res.portals))
      .catch(() => {});
  }, []);

  const selectedConfig = useMemo(
    () => getPortalBySlug(focusedSlug) || primaryPortal,
    [focusedSlug, primaryPortal]
  );
  const selectedLive = livePortals.find((p) => p.slug === selectedConfig.slug);

  const isSuper = roles.includes('Super Administrator') || Boolean(user?.is_superuser);

  return (
    <div className="space-y-8">
      <PortalBreadcrumbs
        items={[
          { label: primaryPortal.shortTitle, to: primaryPortal.portalPath },
          { label: 'Role Ecosystem & Portal Map', to: '/portals', current: true },
        ]}
      />

      <div className="bg-white rounded-2xl border border-gray-200 p-6 lg:p-8 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-gray-500">
            <Network className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Interlinked Six-Role Architecture</span>
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 mt-1">
            IndusMind AI Role Portals &amp; Ecosystem
          </h1>
          <p className="text-sm text-gray-600 mt-1 max-w-2xl">
            Every enterprise role operates a dedicated portal tailored to its exact functional pipeline, interlinked upstream and downstream from field upload to security governance.
          </p>
        </div>

        <Link
          to={primaryPortal.portalPath}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-gray-800 shrink-0 self-start md:self-auto"
        >
          <span>Return to {primaryPortal.shortTitle}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <section aria-label="All six role portals" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {ROLE_PORTALS.map((portal) => {
          const liveItem = livePortals.find((item) => item.slug === portal.slug);
          const isAssigned = roles.includes(portal.roleName);
          const isAccessible = isAssigned || isSuper;
          const isSelected = selectedConfig.slug === portal.slug;

          return (
            <article
              key={portal.slug}
              className={`rounded-2xl border bg-white p-5 flex flex-col justify-between gap-4 transition-all ${
                isSelected ? 'border-gray-900 shadow-md' : 'border-gray-200 shadow-sm hover:border-gray-400'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-gray-900 text-white text-[11px] font-semibold">
                    Role {portal.code}
                  </span>
                  {isAssigned ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-900">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Your Assigned Role
                    </span>
                  ) : isAccessible ? (
                    <span className="text-[11px] font-medium text-gray-600">Oversight Accessible</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Role Restricted
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-base font-semibold text-gray-900">{portal.roleName}</h2>
                  <p className="text-xs font-medium text-gray-500 mt-0.5">{portal.portalTitle}</p>
                  <p className="text-xs text-gray-600 mt-2 leading-relaxed">{portal.tagline}</p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {portal.scopes.map((scope) => (
                    <span
                      key={scope}
                      className="rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-700"
                    >
                      {scope}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2 text-xs">
                <span className="text-gray-500">
                  {liveItem ? `${liveItem.permission_count} perms · ${liveItem.user_count} users` : portal.lifecycleStage}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSearchParams({ focus: portal.slug })}
                    className="rounded-md border border-gray-300 px-2.5 py-1 font-medium text-gray-800 hover:bg-gray-50"
                  >
                    Inspect Links
                  </button>
                  {isAccessible && (
                    <Link
                      to={portal.portalPath}
                      className="rounded-md bg-gray-900 px-2.5 py-1 font-semibold text-white hover:bg-gray-800"
                    >
                      Enter Portal
                    </Link>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section aria-labelledby="focused-role-map" className="bg-white rounded-2xl border border-gray-200 p-6 lg:p-8 space-y-6 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center border-b border-gray-200 pb-6">
          <div className="lg:col-span-8 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Focused Interlink Topology &middot; Role {selectedConfig.code}
            </span>
            <h2 id="focused-role-map" className="text-2xl font-semibold text-gray-900">
              {selectedConfig.roleName} &mdash; {selectedConfig.portalTitle}
            </h2>
            <p className="text-sm text-gray-600">{selectedConfig.tagline}</p>
            {selectedLive && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {selectedLive.permissions.slice(0, 12).map((perm) => (
                  <code
                    key={perm}
                    className="rounded bg-gray-100 border border-gray-200 px-2 py-0.5 text-[11px] text-gray-800"
                  >
                    {perm}
                  </code>
                ))}
                {selectedLive.permissions.length > 12 && (
                  <span className="text-xs text-gray-500">
                    +{selectedLive.permissions.length - 12} more permissions
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="lg:col-span-4 flex justify-center">
            <div className="w-full max-w-[230px] rounded-xl border border-gray-200 bg-gray-50 p-3">
              <RoleVisualShowcase roleCode={selectedConfig.code} isActive />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {selectedConfig.interlinks.map((item) => {
            const targetPortal = getPortalBySlug(item.targetSlug);
            const canEnterTarget = isSuper || roles.includes(item.targetRole);
            const canVisitShared = !item.requiredPermission || hasPermission(item.requiredPermission);

            return (
              <div key={item.targetSlug} className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="uppercase font-semibold text-gray-500">{item.direction}</span>
                  <span className="font-semibold text-gray-900">{item.targetRole}</span>
                </div>
                <div className="text-sm font-semibold text-gray-900">{item.relation}</div>
                <p className="text-xs text-gray-600">{item.description}</p>
                <div className="pt-2 flex flex-wrap gap-2">
                  {canVisitShared && (
                    <Link
                      to={item.sharedRoutePath}
                      className="rounded bg-white border border-gray-300 px-2.5 py-1 text-xs font-semibold text-gray-900 hover:bg-gray-100"
                    >
                      {item.sharedRouteLabel}
                    </Link>
                  )}
                  {canEnterTarget && targetPortal && (
                    <Link
                      to={targetPortal.portalPath}
                      className="rounded bg-gray-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-gray-800"
                    >
                      Open {targetPortal.shortTitle}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default RoleEcosystem;
