/**
 * The app's icon set — import icons from HERE, never from "lucide-react-native".
 *
 * ⚠️ `import { X } from "lucide-react-native"` pulls in the package barrel, which
 * Metro does not tree-shake — ~1600 icons, ~3MB extra on Android (measured on
 * Ninja PRM mobile). The `lucide-react-native/icons/<kebab-name>` subpath (in
 * the package `exports` map) bundles only what we use.
 *
 * Adding an icon: find its kebab-case name at lucide.dev, add a line below.
 */

/* auth */
export { default as ArrowLeft } from "lucide-react-native/icons/arrow-left";
export { default as Eye } from "lucide-react-native/icons/eye";
export { default as EyeOff } from "lucide-react-native/icons/eye-off";
export { default as Lock } from "lucide-react-native/icons/lock";
export { default as LogOut } from "lucide-react-native/icons/log-out";
export { default as Mail } from "lucide-react-native/icons/mail";
export { default as MailCheck } from "lucide-react-native/icons/mail-check";
export { default as ShieldCheck } from "lucide-react-native/icons/shield-check";

/* orgs / portal */
export { default as ArrowLeftRight } from "lucide-react-native/icons/arrow-left-right";
export { default as ArrowRight } from "lucide-react-native/icons/arrow-right";
// lucide 1.x renamed `building-2` → `building` (web CMS uses Building2).
export { default as Building } from "lucide-react-native/icons/building";
export { default as RefreshCw } from "lucide-react-native/icons/refresh-cw";

/* notices / content */
export { default as ArrowUpDown } from "lucide-react-native/icons/arrow-up-down";
export { default as Bell } from "lucide-react-native/icons/bell";
export { default as Calendar } from "lucide-react-native/icons/calendar";
export { default as ChevronDown } from "lucide-react-native/icons/chevron-down";
export { default as ChevronUp } from "lucide-react-native/icons/chevron-up";
export { default as CirclePlay } from "lucide-react-native/icons/circle-play";
export { default as ClipboardList } from "lucide-react-native/icons/clipboard-list";
export { default as ExternalLink } from "lucide-react-native/icons/external-link";
export { default as FileText } from "lucide-react-native/icons/file-text";
export { default as ImageIcon } from "lucide-react-native/icons/image";
export { default as Inbox } from "lucide-react-native/icons/inbox";
export { default as Paperclip } from "lucide-react-native/icons/paperclip";

/* tabs */
export { default as ChartLine } from "lucide-react-native/icons/chart-line";
export { default as LayoutDashboard } from "lucide-react-native/icons/layout-dashboard";
export { default as Sparkles } from "lucide-react-native/icons/sparkles";
export { default as Users } from "lucide-react-native/icons/users";
export { default as Workflow } from "lucide-react-native/icons/workflow";

/* settings */
export { default as ChevronRight } from "lucide-react-native/icons/chevron-right";
export { default as Globe } from "lucide-react-native/icons/globe";
export { default as Info } from "lucide-react-native/icons/info";
export { default as KeyRound } from "lucide-react-native/icons/key-round";
export { default as Settings } from "lucide-react-native/icons/settings";
export { default as UserRound } from "lucide-react-native/icons/user";
export { default as UserX } from "lucide-react-native/icons/user-x";

/* clients */
export { default as Archive } from "lucide-react-native/icons/archive";
export { default as Check } from "lucide-react-native/icons/check";
export { default as Contact } from "lucide-react-native/icons/contact";
export { default as Phone } from "lucide-react-native/icons/phone";
export { default as Search } from "lucide-react-native/icons/search";
export { default as SlidersHorizontal } from "lucide-react-native/icons/sliders-horizontal";
export { default as Tag } from "lucide-react-native/icons/tag";
export { default as X } from "lucide-react-native/icons/x";

/* client detail */
export { default as Activity } from "lucide-react-native/icons/activity";
export { default as ArrowRightLeft } from "lucide-react-native/icons/arrow-right-left";
export { default as CalendarClock } from "lucide-react-native/icons/calendar-clock";
export { default as Compass } from "lucide-react-native/icons/compass";
export { default as DollarSign } from "lucide-react-native/icons/dollar-sign";
export { default as Download } from "lucide-react-native/icons/download";
export { default as FileUp } from "lucide-react-native/icons/file-up";
export { default as Folder } from "lucide-react-native/icons/folder";
export { default as FolderOpen } from "lucide-react-native/icons/folder-open";
export { default as GitBranch } from "lucide-react-native/icons/git-branch";
export { default as IdCard } from "lucide-react-native/icons/id-card";
export { default as Landmark } from "lucide-react-native/icons/landmark";
export { default as LayoutGrid } from "lucide-react-native/icons/layout-grid";
export { default as Link2 } from "lucide-react-native/icons/link-2";
export { default as MapPin } from "lucide-react-native/icons/map-pin";
export { default as MessageSquare } from "lucide-react-native/icons/message-square";
export { default as MessageSquarePlus } from "lucide-react-native/icons/message-square-plus";
export { default as Pencil } from "lucide-react-native/icons/pencil";
export { default as Plus } from "lucide-react-native/icons/plus";
export { default as Repeat } from "lucide-react-native/icons/repeat";
export { default as StickyNote } from "lucide-react-native/icons/sticky-note";
export { default as Trash } from "lucide-react-native/icons/trash";
export { default as Upload } from "lucide-react-native/icons/upload";

// Workflows
export { default as Circle } from "lucide-react-native/icons/circle";
export { default as CircleAlert } from "lucide-react-native/icons/circle-alert";
export { default as CircleCheck } from "lucide-react-native/icons/circle-check";
export { default as ListChecks } from "lucide-react-native/icons/list-checks";
export { default as Share2 } from "lucide-react-native/icons/share-2";
export { default as SquareKanban } from "lucide-react-native/icons/square-kanban";
export { default as UserCheck } from "lucide-react-native/icons/user-check";
export { default as UserPlus } from "lucide-react-native/icons/user-plus";

// Revenue
export { default as Link2Off } from "lucide-react-native/icons/link-2-off";
export { default as Wallet } from "lucide-react-native/icons/wallet";

// ID check
export { default as BadgeCheck } from "lucide-react-native/icons/badge-check";
export { default as CircleMinus } from "lucide-react-native/icons/circle-minus";
export { default as CircleX } from "lucide-react-native/icons/circle-x";
export { default as Copy } from "lucide-react-native/icons/copy";
export { default as Clock } from "lucide-react-native/icons/clock-3";
export { default as Send } from "lucide-react-native/icons/send";
export { default as ShieldAlert } from "lucide-react-native/icons/shield-alert";
