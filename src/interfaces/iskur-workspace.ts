/** İŞKUR workspace placement (backend `IskurWorkspaceResponse`): units, thematic teams and who works where. */

export enum IskurTeamRole {
  Leader = "LEADER",
  Member = "MEMBER",
}

export enum IskurPlacementStatus {
  Provisional = "PROVISIONAL",
  Final = "FINAL",
}

/** Something the coordinator should look at; none of these blocks a change. */
export enum IskurWarning {
  TeamSize = "TEAM_SIZE",
  SubgroupSize = "SUBGROUP_SIZE",
  NoLeader = "NO_LEADER",
  ExtraLeader = "EXTRA_LEADER",
  LeaderFewDays = "LEADER_FEW_DAYS",
  NoLeaderAssigned = "NO_LEADER_ASSIGNED",
  DaysMissing = "DAYS_MISSING",
}

/** Whether an intern has been told about the team they are placed in now ("Ekipleri duyur"). */
export enum IskurAnnouncementState {
  NotTold = "NOT_TOLD",
  TeamChanged = "TEAM_CHANGED",
  Told = "TOLD",
  NotAnIntern = "NOT_AN_INTERN",
}

/** How the e-mail of an intern's last team announcement went. */
export enum IskurAnnouncementMail {
  None = "NONE",
  Waiting = "WAITING",
  Sent = "SENT",
  Failed = "FAILED",
}

export interface IskurAnnouncement {
  state: IskurAnnouncementState;
  toldAt: string | null;
  mail: IskurAnnouncementMail;
}

export interface IskurCoordinator {
  userId: string;
  fullName: string;
}

/** A student or peer mentor of the program, placed or not. */
export interface IskurPerson {
  userId: string;
  fullName: string;
  email: string;
  department: string | null;
  iskurParticipant: boolean;
  /** Holds the Akran Mentoru badge (or was a peer mentor before badges); false shows "Rozet bekleniyor". */
  peerMentor: boolean;
}

export interface IskurWeeklySplit {
  totalMinutes: number;
  mentoringMinutes: number;
  teamMinutes: number;
  mentoringIsDefault: boolean;
}

export interface IskurPlacement extends IskurPerson {
  teamId: string;
  role: IskurTeamRole;
  leaderId: string | null;
  status: IskurPlacementStatus;
  weeklyDays: number | null;
  split: IskurWeeklySplit | null;
  warnings: IskurWarning[];
  finalizedAt: string | null;
  announcement: IskurAnnouncement | null;
}

export interface IskurTeam {
  id: string;
  name: string;
  sortOrder: number;
  /** Leaders first, each followed by their sub-group, then members without a leader. */
  people: IskurPlacement[];
  warnings: IskurWarning[];
}

export interface IskurUnit {
  id: string;
  name: string;
  sortOrder: number;
  coordinator: IskurCoordinator | null;
  teams: IskurTeam[];
}

export interface IskurWorkspace {
  programId: string;
  units: IskurUnit[];
  /** In the program and not placed yet. */
  pool: IskurPerson[];
  coordinators: IskurCoordinator[];
  counts: {
    interns: number;
    placed: number;
    finalized: number;
    leaders: number;
  };
  /** False while the server sends no e-mail: an announcement is then a bell message only. */
  mailOn: boolean;
}

export interface IskurUnitInput {
  name: string;
  coordinatorId: string | null;
}

export interface IskurTeamInput {
  name: string;
}

export interface IskurPlacementInput {
  teamId: string;
  role: IskurTeamRole;
  leaderId: string | null;
  weeklyDays: number | null;
  /** Null keeps the default share for the days. */
  mentoringMinutes: number | null;
}

/** One team, one unit, or (neither set) the whole program: what a finalize or an announcement covers. */
export interface IskurScopeInput {
  teamId: string | null;
  unitId: string | null;
}
