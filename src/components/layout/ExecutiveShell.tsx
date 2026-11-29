import { useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  Compass,
  Download,
  GitBranch,
  Globe2,
  LayoutDashboard,
  Menu,
  Plane,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  AggregatedMetrics,
  AirportCode,
  AnalyticsFilter,
  DashboardEdition,
  DataStatus,
  MarketTier,
  ModuleId,
  ZfwDatasetPayload,
} from '../../types/intelligence';
import { PanelLeftClose, PanelLeftOpen, Sparkles } from 'lucide-react';
import type { V2SectionId } from '../v2/V2DecisionWorkspace';
import type { V3SectionId } from '../v3/V3SignatureWorkspace';

export type ExtendedModuleId = ModuleId | 'advanced' | V2SectionId | V3SectionId;

export interface ModuleNavItem {
  id: ExtendedModuleId;
  index: string;
  label: string;
  editions: DashboardEdition[];
  icon: typeof LayoutDashboard;
}

export const ZFW_MODULES: ModuleNavItem[] = [
  // Version 2 Dedicated Decision Intelligence Workbench Modules
  {
    id: 'v2-scoring',
    index: '01',
    label: 'Ranking, Scoring & Scenarios',
    editions: ['v2'],
    icon: SlidersHorizontal,
  },
  {
    id: 'v2-sensitivity',
    index: '02',
    label: 'Weight Sensitivity & Crossovers',
    editions: ['v2'],
    icon: Activity,
  },
  {
    id: 'v2-growth',
    index: '03',
    label: 'YoY, 2019 & Forecast Gate',
    editions: ['v2'],
    icon: TrendingUp,
  },
  {
    id: 'v2-drilldown',
    index: '04',
    label: 'Hub Drill-Down & GCC Mix',
    editions: ['v2'],
    icon: GitBranch,
  },
  {
    id: 'v2-audit',
    index: '05',
    label: 'Anomalies, Methods & Exports',
    editions: ['v2'],
    icon: ShieldCheck,
  },

  // Version 3 Signature Edition Modules (Exact 7 Items)
  {
    id: 'v3-executive',
    index: '01',
    label: 'Executive',
    editions: ['v3'],
    icon: LayoutDashboard,
  },
  {
    id: 'v3-airports',
    index: '02',
    label: 'UAE Airports',
    editions: ['v3'],
    icon: Plane,
  },
  {
    id: 'v3-markets',
    index: '03',
    label: 'Global Markets',
    editions: ['v3'],
    icon: Globe2,
  },
  {
    id: 'v3-growth',
    index: '04',
    label: 'Growth Intelligence',
    editions: ['v3'],
    icon: TrendingUp,
  },
  {
    id: 'v3-forecast',
    index: '05',
    label: 'Forecast & Anomalies',
    editions: ['v3'],
    icon: Activity,
  },
  {
    id: 'v3-decision',
    index: '06',
    label: 'Decision Studio',
    editions: ['v3'],
    icon: SlidersHorizontal,
  },
  {
    id: 'v3-evidence',
    index: '07',
    label: 'Data & Evidence',
    editions: ['v3'],
    icon: ShieldCheck,
  },

  // Version 1 Modules (Preserved)
  {
    id: 'overview',
    index: '01',
    label: 'Executive Overview',
    editions: ['v1'],
    icon: LayoutDashboard,
  },
  {
    id: 'airports',
    index: '02',
    label: 'UAE Airport Comparison',
    editions: ['v1'],
    icon: Plane,
  },
  {
    id: 'growth',
    index: '05',
    label: 'YoY Passenger Growth',
    editions: ['v1'],
    icon: TrendingUp,
  },
  {
    id: 'quality',
    index: '08',
    label: 'Data Quality & CSV Ingestion',
    editions: ['v1'],
    icon: ShieldCheck,
  },
  {
    id: 'recommendations',
    index: '09',
    label: 'ZFW Expansion Strategy',
    editions: ['v1'],
    icon: Building2,
  },
  {
    id: 'methodology',
    index: '10',
    label: 'Methodology & Limitations',
    editions: ['v1'],
    icon: BookOpen,
  },
];

interface ExecutiveShellProps {
  edition: DashboardEdition;
  onChangeEdition: (ed: DashboardEdition) => void;
  activeModule: ExtendedModuleId;
  onSelectModule: (id: ExtendedModuleId) => void;
  dataset: ZfwDatasetPayload | null;
  analytics: AggregatedMetrics | null;
  filters: AnalyticsFilter;
  onChangeFilters: (next: AnalyticsFilter) => void;
  onExportBrief: () => void;
  children: ReactNode;
}

export function ExecutiveShell({
  edition,
  onChangeEdition,
  activeModule,
  onSelectModule,
  dataset,
  analytics,
  filters,
  onChangeFilters,
  onExportBrief,
  children,
}: ExecutiveShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const visibleModules = ZFW_MODULES.filter((m) => m.editions.includes(edition));
  const currentModule =
    visibleModules.find((m) => m.id === activeModule) ?? visibleModules[0];
  const years = dataset?.datasetMeta.coverageYears ?? [2019, 2020, 2021, 2022, 2023, 2024];

  const isV2 = edition === 'v2';
  const isV3 = edition === 'v3';
  const isCompactV3 = isV3 && sidebarCollapsed;

  const handleSelectNav = (id: ExtendedModuleId) => {
    onSelectModule(id);
    setMobileMenuOpen(false);
  };

  const resetFilters = () => {
    onChangeFilters({
      airport: 'ALL',
      year: 'ALL',
      tier: 'ALL',
      status: 'ALL',
    });
  };

  const hasActiveFilter =
    filters.airport !== 'ALL' ||
    filters.year !== 'ALL' ||
    filters.tier !== 'ALL' ||
    filters.status !== 'ALL';

  const editionSubtitle =
    edition === 'v1'
      ? 'Version 1 · Executive Intelligence'
      : edition === 'v2'
        ? 'Version 2 · Decision Intelligence'
        : 'V3 · Signature Edition';

  const SidebarContent = (
    <div
      className={
        isV3
          ? 'flex flex-col h-full bg-[#132030] text-[#F7F3EC] border-r border-[#B18A4A]/20'
          : isV2
            ? 'flex flex-col h-full bg-[#0F172A] text-slate-100 border-r border-slate-800'
            : 'flex flex-col h-full bg-[#1E0B14] text-[#FAF6F0] border-r border-[#361625]'
      }
    >
      <div
        className={
          isV3
            ? `py-5 border-b border-[#B18A4A]/25 flex items-center justify-between ${isCompactV3 ? 'px-3 justify-center' : 'px-5'}`
            : isV2
              ? 'px-6 py-6 border-b border-slate-800'
              : 'px-6 py-6 border-b border-[#361625]'
        }
      >
        <div className="flex items-center gap-3 min-w-0">
          {isV3 ? (
            <svg
              width="32"
              height="32"
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="1.5"
                y="1.5"
                width="33"
                height="33"
                rx="7"
                stroke="#B18A4A"
                strokeWidth="1.25"
                fill="#1F334B"
              />
              <polygon
                points="18,7 27,18 18,29 9,18"
                stroke="#B18A4A"
                strokeWidth="1.25"
                fill="#172638"
              />
              <circle cx="18" cy="18" r="2.2" fill="#FFFFFF" />
            </svg>
          ) : isV2 ? (
            <svg
              width="34"
              height="34"
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="1.5"
                y="1.5"
                width="33"
                height="33"
                rx="6"
                stroke="#3B82F6"
                strokeWidth="1.4"
                fill="#1E293B"
              />
              <path
                d="M10 24L16 14L21 19L26 11"
                stroke="#60A5FA"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="26" cy="11" r="2.2" fill="#F8FAFC" />
            </svg>
          ) : (
            <svg
              width="34"
              height="34"
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="1.5"
                y="1.5"
                width="33"
                height="33"
                rx="6"
                stroke="#D2B06B"
                strokeWidth="1.25"
              />
              <polygon
                points="18,6 28,18 18,30 8,18"
                stroke="#D2B06B"
                strokeWidth="1.2"
                fill="#4A1224"
              />
              <circle cx="18" cy="18" r="2.5" fill="#FAF6F0" />
            </svg>
          )}
          {!isCompactV3 && (
            <div className="min-w-0">
              <p
                className={
                  isV3
                    ? 'font-heading text-[18px] font-bold tracking-[-0.02em] text-white leading-none truncate'
                    : isV2
                      ? 'font-heading text-lg font-bold tracking-[-0.02em] text-white leading-none'
                      : 'font-heading text-xl font-bold tracking-[-0.02em] text-[#FAF6F0] leading-none'
                }
              >
                ZFW Nexus
              </p>
              <p
                className={
                  isV3
                    ? 'mt-1 text-xs font-medium text-[#B18A4A] truncate'
                    : isV2
                      ? 'mt-1 text-xs text-blue-400 font-medium'
                      : 'mt-1 text-xs text-[#D2B06B] font-medium'
                }
              >
                {isV3
                  ? 'Airport Expansion BI'
                  : isV2
                    ? 'Decision Analytics Workbench'
                    : 'Zafeer Fine Jewellery & Watches'}
              </p>
            </div>
          )}
        </div>
        {isV3 && !isCompactV3 && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            aria-label="Collapse sidebar"
            className="hidden lg:inline-flex p-1.5 rounded-md text-[#F2EBDD]/70 hover:text-[#B18A4A] cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav
        className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1"
        aria-label="Primary intelligence modules"
      >
        {isCompactV3 && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            aria-label="Expand sidebar"
            className="w-full flex items-center justify-center py-2 mb-2 rounded-lg text-[#B18A4A] hover:bg-[#1F334B] cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}
        {visibleModules.map((mod) => {
          const Icon = mod.icon;
          const isActive = mod.id === activeModule;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => handleSelectNav(mod.id)}
              title={mod.label}
              className={
                isV3
                  ? `w-full flex items-center ${isCompactV3 ? 'justify-center px-2' : 'gap-3 px-3'} py-2.5 rounded-lg text-left font-heading text-[13.5px] font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#21354E] text-[#FFFFFF] font-semibold border border-[#B18A4A]/50 shadow-xs'
                        : 'text-[#F2EBDD]/85 hover:bg-[#1E3148] hover:text-[#FFFFFF] border border-transparent'
                    }`
                  : isV2
                    ? `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left font-heading text-[13px] font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-600 text-white font-semibold'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`
                    : `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left font-heading text-[13px] font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#4A1224] text-[#FAF6F0] font-semibold border border-[#D2B06B]/30'
                          : 'text-[#D8CBB8] hover:bg-[#2C121F] hover:text-[#FAF6F0] border border-transparent'
                      }`
              }
            >
              <Icon
                className={
                  isV3
                    ? `w-4 h-4 shrink-0 ${isActive ? 'text-[#B18A4A]' : 'text-[#F2EBDD]/65'}`
                    : isV2
                      ? `w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`
                      : `w-4 h-4 shrink-0 ${isActive ? 'text-[#D2B06B]' : 'text-[#A98E97]'}`
                }
                strokeWidth={1.75}
              />
              {!isCompactV3 && (
                <>
                  {!isV3 && (
                    <span
                      className={
                        isV2
                          ? `font-mono text-[11px] w-4 shrink-0 ${isActive ? 'text-blue-100' : 'text-blue-400'}`
                          : 'font-mono text-[11px] text-[#D2B06B] w-4 shrink-0'
                      }
                    >
                      {mod.index}
                    </span>
                  )}
                  <span className="truncate">{mod.label}</span>
                </>
              )}
            </button>
          );
        })}
      </nav>

      {!isCompactV3 && (
        <div
          className={
            isV3
              ? 'px-4 py-3.5 border-t border-[#B18A4A]/20 text-xs space-y-1.5'
              : isV2
                ? 'p-5 border-t border-slate-800 text-xs space-y-2'
                : 'p-5 border-t border-[#361625] text-xs space-y-2'
          }
        >
          <div className={`flex items-center justify-between ${isV3 ? 'text-[#F7F3EC]/75' : 'text-slate-400'}`}>
            <span>Sources</span>
            <span
              className={
                isV3
                  ? 'font-medium text-[#B18A4A]'
                  : `font-mono ${isV2 ? 'text-blue-400' : 'text-[#D2B06B]'}`
              }
            >
              {dataset?.datasetMeta.isDemoMode ? 'Demo Data' : '4 Cleaned CSVs'}
            </span>
          </div>
          {analytics && (
            <div className={`flex items-center justify-between ${isV3 ? 'text-[#F7F3EC]/75' : 'text-slate-400'}`}>
              <span>Completeness</span>
              <span className="tabular-nums font-medium text-white">
                {analytics.dataQuality.completenessRatioPct.toFixed(1)}%
              </span>
            </div>
          )}
          {!isV3 && (
            <p className="text-xs leading-relaxed pt-0.5 text-slate-400">
              {editionSubtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div
      className={
        isV3
          ? 'v3-theme min-h-screen flex bg-[#F7F3EC] text-[#172638] transition-colors duration-200'
          : isV2
            ? 'min-h-screen flex bg-[#F4F6FA] text-slate-900 transition-colors duration-200'
            : 'min-h-screen flex bg-[#FAF6F0] text-[#230E18] transition-colors duration-200'
      }
    >
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          isCompactV3 ? 'w-[68px]' : isV3 ? 'w-[236px]' : 'w-[272px]'
        }`}
      >
        {SidebarContent}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/75"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-4 right-4 p-2 rounded-lg text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: 3 clean zones */}
        <header
          className={
            isV3
              ? 'bg-white/95 border-b border-[#E5DEC9] px-5 lg:px-8 py-3.5 flex items-center justify-between gap-6'
              : isV2
                ? 'bg-white border-b border-slate-200 px-5 lg:px-8 py-4 flex items-center justify-between gap-8'
                : 'bg-[#FFFDF9] border-b border-[#E4D8CA] px-5 lg:px-8 py-4 flex items-center justify-between gap-8'
          }
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-baseline gap-2.5 min-w-0">
              {!isV3 && (
                <span
                  className={
                    isV2
                      ? 'font-mono text-xs text-blue-600 font-semibold whitespace-nowrap shrink-0'
                      : 'font-mono text-xs text-[#967231] whitespace-nowrap shrink-0'
                  }
                >
                  {currentModule.index}.
                </span>
              )}
              <h1
                className={
                  isV3
                    ? 'v3-page-title font-heading text-2xl sm:text-[28px] font-bold text-[#1E242E] tracking-[-0.025em] truncate'
                    : isV2
                      ? 'font-heading text-xl sm:text-2xl font-bold tracking-[-0.02em] text-slate-900 truncate'
                      : 'font-heading text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#230E18] truncate'
                }
              >
                {currentModule.label}
              </h1>
            </div>
          </div>

          <div
            className={
              isV3
                ? 'hidden md:flex items-center gap-2.5 text-xs text-[#172638]/65 whitespace-nowrap shrink-0'
                : isV2
                  ? 'hidden md:flex items-center gap-3 text-xs text-slate-500 whitespace-nowrap shrink-0'
                  : 'hidden md:flex items-center gap-3 text-xs text-[#6B535D] whitespace-nowrap shrink-0'
            }
          >
            <span
              className={
                isV3
                  ? 'text-[#526F68] font-medium'
                  : isV2
                    ? 'font-mono text-emerald-700 font-medium'
                    : 'font-mono text-[#874752]'
              }
            >
              {dataset?.datasetMeta.isDemoMode
                ? 'Demo placeholder'
                : '4 verified CSVs'}
            </span>
            <span aria-hidden="true">·</span>
            <span className={isV3 ? 'tabular-nums text-[#172638]/70' : 'font-mono tabular-nums'}>
              {analytics?.referenceYear ?? 2024} reference
            </span>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onExportBrief}
              className={
                isV3
                  ? 'inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#172638] text-white text-xs font-medium hover:bg-[#1E3148] transition-colors cursor-pointer whitespace-nowrap shrink-0'
                  : isV2
                    ? 'inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap shrink-0'
                    : 'inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4A1224] text-[#FAF6F0] text-xs font-semibold hover:bg-[#5E182F] transition-colors cursor-pointer whitespace-nowrap shrink-0'
              }
            >
              <Download className={`w-3.5 h-3.5 ${isV3 ? 'text-[#B18A4A]' : 'text-[#D2B06B]'}`} />
              <span>{isV3 ? 'Export brief' : 'Export JSON Brief'}</span>
            </button>
          </div>
        </header>

        {/* Honest DEMO DATA Notice only if demo mode is active */}
        {dataset?.datasetMeta.isDemoMode && (
          <div className="bg-[#F4EAEB] border-b border-[#DFC4C8] px-5 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#4A1224]">
            <p className="leading-snug">
              <strong className="font-mono font-semibold">DEMO DATA NOTICE:</strong>{' '}
              Current figures are structural placeholders.
            </p>
            <button
              type="button"
              onClick={() => onSelectModule(isV3 ? 'v3-evidence' : 'quality')}
              className="font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              Upload CSV / JSON →
            </button>
          </div>
        )}

        {/* Workspace Toolbar: Edition Switcher (V1/V2 only) + Analytical Filters */}
        <div
          className={
            isV3
              ? 'bg-[#F7F3EC] border-b border-[#E5DEC9] px-5 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3'
              : isV2
                ? 'bg-slate-50 border-b border-slate-200 px-5 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4'
                : 'bg-[#FAF6F0] border-b border-[#E4D8CA] px-5 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4'
          }
        >
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Edition Switcher shown only in V1/V2; omitted from final V3 interface */}
            {!isV3 && (
              <div
                className={
                  isV2
                    ? 'flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg'
                    : 'flex items-center gap-1 p-1 bg-[#EFE7DC] rounded-lg'
                }
                role="group"
                aria-label="Dashboard version selector"
              >
                {(
                  [
                    { id: 'v1', label: 'V1 · Executive' },
                    { id: 'v2', label: 'V2 · Decision' },
                    { id: 'v3', label: 'V3 · Signature' },
                  ] as const
                ).map((ed) => (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => onChangeEdition(ed.id)}
                    className={
                      isV2
                        ? `px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            edition === ed.id
                              ? 'bg-slate-900 text-white font-semibold shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`
                        : `px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            edition === ed.id
                              ? 'bg-[#4A1224] text-[#FAF6F0] font-semibold shadow-sm'
                              : 'text-[#5C444E] hover:text-[#230E18]'
                          }`
                    }
                  >
                    {ed.label}
                  </button>
                ))}
              </div>
            )}

            {!isV2 && (
              <>
                <div
                  className={
                    isV3
                      ? 'flex items-center gap-1 p-1 bg-[#ECE5D7] rounded-lg'
                      : 'flex items-center gap-1 p-1 bg-[#EFE7DC] rounded-lg'
                  }
                >
                  {(['ALL', 'DXB', 'AUH', 'SHJ', 'RKT'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() =>
                        onChangeFilters({
                          ...filters,
                          airport: code as 'ALL' | AirportCode,
                        })
                      }
                      className={
                        isV3
                          ? `px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              filters.airport === code
                                ? 'bg-white text-[#172638] font-semibold shadow-xs'
                                : 'text-[#172638]/70 hover:text-[#172638]'
                            }`
                          : `px-2.5 py-1 text-xs font-mono rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              filters.airport === code
                                ? 'bg-[#FFFDF9] text-[#230E18] font-semibold shadow-sm'
                                : 'text-[#5C444E] hover:text-[#230E18]'
                            }`
                      }
                    >
                      {code === 'ALL' ? (isV3 ? 'All hubs' : 'All Hubs') : code}
                    </button>
                  ))}
                </div>

                <label
                  className={`flex items-center gap-1.5 text-xs ${
                    isV3 ? 'text-[#172638]/80 font-medium' : 'text-[#5C444E]'
                  }`}
                >
                  <span>Year</span>
                  <select
                    value={filters.year}
                    onChange={(e) =>
                      onChangeFilters({
                        ...filters,
                        year:
                          e.target.value === 'ALL' ? 'ALL' : Number(e.target.value),
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs ${
                      isV3
                        ? 'bg-[#FFFFFF] border border-[#B18A4A]/35 text-[#172638] font-medium tabular-nums'
                        : 'bg-[#FFFDF9] border border-[#D8CBB8] text-[#230E18] font-mono'
                    }`}
                  >
                    <option value="ALL">Latest (2024)</option>
                    {years.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </label>

                <label
                  className={`flex items-center gap-1.5 text-xs ${
                    isV3 ? 'text-[#172638]/80 font-medium' : 'text-[#5C444E]'
                  }`}
                >
                  <span>Market</span>
                  <select
                    value={filters.tier}
                    onChange={(e) =>
                      onChangeFilters({
                        ...filters,
                        tier: e.target.value as 'ALL' | MarketTier,
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs ${
                      isV3
                        ? 'bg-[#FFFFFF] border border-[#B18A4A]/35 text-[#172638] font-medium'
                        : 'bg-[#FFFDF9] border border-[#D8CBB8] text-[#230E18]'
                    }`}
                  >
                    <option value="ALL">All Markets</option>
                    <option value="GCC">GCC Only</option>
                    <option value="International">International</option>
                  </select>
                </label>

                {!isV3 && (
                  <label className="flex items-center gap-2 text-xs text-[#5C444E]">
                    <span>Provenance</span>
                    <select
                      value={filters.status}
                      onChange={(e) =>
                        onChangeFilters({
                          ...filters,
                          status: e.target.value as 'ALL' | DataStatus,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#D8CBB8] text-xs text-[#230E18]"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="verified">Verified</option>
                      <option value="estimated">Estimated</option>
                      <option value="missing">Missing</option>
                    </select>
                  </label>
                )}
              </>
            )}
          </div>

          {hasActiveFilter && !isV2 && (
            <button
              type="button"
              onClick={resetFilters}
              className={`text-xs font-medium cursor-pointer whitespace-nowrap ${
                isV3
                  ? 'text-[#172638]/80 hover:text-[#B18A4A]'
                  : 'text-[#4A1224] hover:text-[#967231]'
              }`}
            >
              {isV3 ? 'Reset filters' : 'Reset Filters'}
            </button>
          )}
        </div>

        <main className={`flex-1 w-full mx-auto ${isV3 ? 'px-5 lg:px-8 py-6 max-w-[1360px]' : 'px-5 lg:px-7 py-5 max-w-[1360px]'}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
