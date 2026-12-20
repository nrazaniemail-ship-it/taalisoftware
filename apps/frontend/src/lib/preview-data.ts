type DemoOrganization = {
  id: string; code: string; legalName: string; displayName: string; status: string;
  projectCount: number; industry: string; sizeCategory: "small" | "medium" | "large";
};
type DemoTeamMember = { userId: string; fullName: string; role: "lead_assessor" | "assessor" };
type DemoProject = {
  id: string; code: string; title: string; status: string; organizationId: string;
  organizationName: string; modelTitle: string; modelVersion: string; team: DemoTeamMember[];
};
type DemoSubmission = {
  id: string; kind: "statement" | "assessment"; title: string; status: "pending" | "accepted" | "returned";
  organizationName: string; projectTitle: string; projectCode: string; submittedByName: string;
  submittedAt: string; reviewNote: string | null; payloadSha256: string;
};

const organization: DemoOrganization = {
  id: "demo-org-01", code: "NZ-DEMO-001", legalName: "شرکت نمونه پیشرو ایرانیان",
  displayName: "شرکت نمونه پیشرو", status: "active", projectCount: 2,
  industry: "فناوری اطلاعات", sizeCategory: "large",
};

const projects: DemoProject[] = [
  {
    id: "demo-project-01", code: "NZ-P-1405-001", title: "پروژه تعالی سازمانی ۱۴۰۵",
    status: "assessment_in_progress", organizationId: organization.id, organizationName: organization.displayName,
    modelTitle: "مدل تعالی سازمانی EFQM", modelVersion: "2025",
    team: [
      { userId: "demo-person-01", fullName: "مریم رضایی", role: "lead_assessor" },
      { userId: "demo-person-02", fullName: "علی محمدی", role: "assessor" },
      { userId: "demo-person-03", fullName: "سارا احمدی", role: "assessor" },
    ],
  },
  {
    id: "demo-project-02", code: "NZ-P-1405-002", title: "بهبود عملکرد و تحول دیجیتال",
    status: "statement_in_progress", organizationId: organization.id, organizationName: organization.displayName,
    modelTitle: "مدل تعالی سازمانی EFQM", modelVersion: "2025",
    team: [
      { userId: "demo-person-04", fullName: "رضا کریمی", role: "lead_assessor" },
      { userId: "demo-person-05", fullName: "نرگس موسوی", role: "assessor" },
    ],
  },
];

const submissions: DemoSubmission[] = [
  {
    id: "demo-submission-01", kind: "statement", title: "اظهارنامه تعالی سازمانی ۱۴۰۵",
    status: "pending", organizationName: organization.displayName, projectTitle: projects[0]!.title,
    projectCode: projects[0]!.code, submittedByName: "کارشناس تعالی سازمان", submittedAt: "2026-12-10T09:30:00.000Z",
    reviewNote: null, payloadSha256: "demo-payload-statement",
  },
  {
    id: "demo-submission-02", kind: "assessment", title: "گزارش خودارزیابی و نتایج",
    status: "accepted", organizationName: organization.displayName, projectTitle: projects[0]!.title,
    projectCode: projects[0]!.code, submittedByName: "مدیر پروژه تعالی", submittedAt: "2026-12-08T11:15:00.000Z",
    reviewNote: "دریافت و ثبت شد؛ در مرحله بعد وارد فرایند اجماع می‌شود.", payloadSha256: "demo-payload-assessment",
  },
  {
    id: "demo-submission-03", kind: "statement", title: "نسخه اولیه اظهارنامه",
    status: "returned", organizationName: organization.displayName, projectTitle: projects[1]!.title,
    projectCode: projects[1]!.code, submittedByName: "کارشناس تدوین اظهارنامه", submittedAt: "2026-12-05T08:00:00.000Z",
    reviewNote: "برای تکمیل شواهد معیارهای نتایج بازگردانده شد.", payloadSha256: "demo-payload-returned",
  },
];

const directory = [
  { id: "demo-person-01", userId: "demo-person-01", directoryCode: "AS-001", fullName: "مریم رضایی", email: "maryam@example.test", phone: null, directoryType: "assessor", specialties: ["راهبرد", "نتایج"], experienceYears: 12, qualificationStatus: "qualified", isActive: true, credentialStatus: "active", roles: ["lead_assessor", "assessor"] },
  { id: "demo-person-02", userId: "demo-person-02", directoryCode: "AS-002", fullName: "علی محمدی", email: "ali@example.test", phone: null, directoryType: "assessor", specialties: ["فرهنگ سازمانی", "عملیات"], experienceYears: 8, qualificationStatus: "qualified", isActive: true, credentialStatus: "active", roles: ["assessor"] },
  { id: "demo-person-03", userId: "demo-person-03", directoryCode: "AS-003", fullName: "سارا احمدی", email: "sara@example.test", phone: null, directoryType: "assessor", specialties: ["مشتریان", "پایداری"], experienceYears: 7, qualificationStatus: "qualified", isActive: true, credentialStatus: "active", roles: ["assessor"] },
];

const organizationUsers = [
  { userId: "demo-org-user-01", directoryCode: "ORG-001", fullName: "کارشناس تعالی سازمان", email: "excellence@example.test", phone: null, isActive: true, roles: ["organization_excellence_officer"], credentialStatus: "active" },
  { userId: "demo-org-user-02", directoryCode: "ORG-002", fullName: "کارشناس تدوین اظهارنامه", email: "editor@example.test", phone: null, isActive: true, roles: ["statement_editor"], credentialStatus: "active" },
];

export async function previewApiRequest<T>(path: string, method = "GET"): Promise<T> {
  if (method.toUpperCase() !== "GET") {
    throw new Error("این عملیات در حالت پیش‌نمایش غیرفعال است؛ هیچ تغییری در سامانه واقعی ثبت نمی‌شود.");
  }

  const [pathname, query = ""] = path.split("?", 2);
  const params = new URLSearchParams(query);
  let result: unknown;

  if (pathname === "/center/organizations" || pathname === "/organizations") {
    result = [organization];
  } else if (pathname === "/center/projects" || pathname === "/org/projects") {
    result = projects;
  } else if (pathname === "/center/submissions" || pathname === "/org/submissions") {
    const projectId = params.get("projectId");
    result = submissions.filter((item) => !projectId || projects.find((project) => project.id === projectId)?.title === item.projectTitle);
  } else if (pathname === "/center/directory") {
    result = directory.filter((person) => {
      const type = params.get("type");
      const q = (params.get("q") ?? "").toLocaleLowerCase("fa");
      return (!type || person.directoryType === type) && (!q || `${person.fullName} ${person.email} ${person.directoryCode}`.toLocaleLowerCase("fa").includes(q));
    });
  } else if (pathname === "/org/users") {
    result = organizationUsers;
  } else if (pathname.startsWith("/center/organizations/")) {
    result = organization;
  } else if (pathname.startsWith("/center/projects/")) {
    const id = pathname.split("/").at(-1);
    result = projects.find((project) => project.id === id) ?? null;
  } else if (pathname.startsWith("/center/submissions/")) {
    const id = pathname.split("/").at(-1);
    const submission = submissions.find((item) => item.id === id);
    result = { payload: { demo: true, title: submission?.title ?? "سند نمونه", note: "این محتوا صرفاً داده آزمایشی است." } };
  } else {
    result = [];
  }

  return JSON.parse(JSON.stringify(result)) as T;
}
