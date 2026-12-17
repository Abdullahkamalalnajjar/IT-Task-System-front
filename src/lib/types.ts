// Shapes returned by the API (see the Application layer DTOs in the backend).

export type Role = "Administrator" | "Manager" | "Employee";
export type WorkKind = "Task" | "Ticket";
export type WorkStatus = "Pending" | "InProgress" | "Completed";
export type WorkPriority = "Urgent" | "High" | "Normal";
export type Availability = "Available" | "Busy" | "AtCapacity" | "Unavailable";
export type DateBasis = "Scheduled" | "Created" | "Due" | "Completed" | "Worked";
export type Lang = "en" | "ar";
export type Theme = "light" | "dark";

export const PERMISSIONS = {
  usersManage: "users:manage",
  workItemsManage: "workitems:manage",
  employeesReadAll: "employees:read-all",
  reportsReadAll: "reports:read-all",
  settingsManage: "settings:manage",
  auditReadAll: "audit:read-all",
} as const;

export interface CurrentUser {
  id: string;
  fullName: string;
  email: string;
  userName: string;
  role: Role;
  permissions: string[];
  mustChangePassword: boolean;
  language: Lang | null;
  theme: Theme | null;
  isUnavailable: boolean;
  createdUtc: string;
  lastLoginUtc: string | null;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  userName: string;
  role: Role;
  isActive: boolean;
  mustChangePassword: boolean;
  isUnavailable: boolean;
  maxActiveTasks: number | null;
  createdUtc: string;
  lastLoginUtc: string | null;
}

export interface UserStats {
  total: number;
  administrators: number;
  managers: number;
  employees: number;
  active: number;
  inactive: number;
}

export interface Lookup {
  id: number;
  name: string;
  nameAr: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface LocationLookup extends Lookup {
  areas: Lookup[];
}

export interface Assignee {
  id: string;
  fullName: string;
  role: Role;
  availability: Availability;
  activeCount: number;
  inProgressCount: number;
  overdueCount: number;
  maxActive: number;
}

export interface WorkItem {
  id: number;
  kind: WorkKind;
  reference: string;
  name: string;
  typeId: number;
  typeName: string;
  typeNameAr: string | null;
  locationId: number;
  locationName: string;
  locationNameAr: string | null;
  areaId: number | null;
  areaName: string | null;
  areaNameAr: string | null;
  date: string;
  dueDate: string | null;
  status: WorkStatus;
  priority: WorkPriority;
  isOverdue: boolean;
  assignedToId: string | null;
  assignedToName: string | null;
  sourceId: number | null;
  sourceName: string | null;
  sourceNameAr: string | null;
  sourceDetail: string | null;
  ticketId: number | null;
  createdById: string | null;
  createdByName: string | null;
  createdUtc: string;
  assignedAtUtc: string | null;
  startedAtUtc: string | null;
  completedAtUtc: string | null;
  lastModifiedUtc: string | null;
}

export type HistoryField = "Created" | "Status" | "Assignment" | "Priority" | "DueDate" | "Edited" | "Deleted";

export interface HistoryEntry {
  id: number;
  field: HistoryField;
  oldValue: string | null;
  newValue: string | null;
  note: string | null;
  changedByName: string | null;
  changedAtUtc: string;
}

export interface Attachment {
  id: number;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedByName: string | null;
  createdUtc: string;
}

export interface WorkItemDetail extends WorkItem {
  description: string | null;
  overrideReason: string | null;
  ticket: { id: number; reference: string; name: string } | null;
  linkedTasks: WorkItem[];
  history: HistoryEntry[];
  attachments: Attachment[];
  canEdit: boolean;
  canChangeStatus: boolean;
  canReassign: boolean;
  canDelete: boolean;
}

export interface SaveWorkItem {
  name: string;
  description: string | null;
  taskTypeId: number;
  locationId: number;
  locationAreaId: number | null;
  date: string;
  dueDate: string | null;
  status: WorkStatus;
  priority: WorkPriority;
  assignedToId: string | null;
  assignmentSourceId: number | null;
  assignmentSourceDetail: string | null;
  ticketId: number | null;
  overrideReason: string | null;
}

export interface DaySummary {
  totalToday: number;
  completed: number;
  inProgress: number;
  pending: number;
  overdue: number;
  urgent: number;
  unassigned: number;
  dueToday: number;
  createdToday: number;
  completedToday: number;
}

export interface DashboardSummary {
  date: string;
  tasks: DaySummary;
  tickets: DaySummary;
}

export interface TeamMember {
  userId: string;
  fullName: string;
  email: string;
  userName: string;
  role: Role;
  isActive: boolean;
  availability: Availability;
  maxActive: number;
  assigned: number;
  completed: number;
  inProgress: number;
  pending: number;
  overdue: number;
}

export interface StatusCounts {
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  overdue: number;
  urgent: number;
}

export interface ReportGroup extends StatusCounts {
  key: string;
  name: string;
  nameAr: string | null;
}

export interface Report {
  from: string;
  to: string;
  basis: DateBasis;
  totals: StatusCounts;
  byEmployee: ReportGroup[];
  byLocation: ReportGroup[];
  byType: ReportGroup[];
  byPriority: ReportGroup[];
}

export interface EmployeeProfile {
  member: TeamMember;
  from: string;
  to: string;
  summary: StatusCounts;
  tasks: number;
  tickets: number;
  completionRate: number;
  averageCompletionHours: number | null;
  days: { date: string; total: number; completed: number; inProgress: number; pending: number }[];
}

export interface AppNotification {
  id: number;
  type: "Assigned" | "StatusChanged" | "DueSoon" | "Overdue";
  workItemId: number | null;
  kind: WorkKind | null;
  reference: string | null;
  title: string | null;
  data: string | null;
  actorName: string | null;
  isRead: boolean;
  createdUtc: string;
}

export interface AuditLog {
  id: number;
  userId: string | null;
  userName: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  summary: string | null;
  ipAddress: string | null;
  createdUtc: string;
}

export interface SystemSettings {
  maxActiveTasks: number;
  employeesCanCreate: boolean;
  passwordHistoryCount: number;
  tempPasswordHours: number;
}
