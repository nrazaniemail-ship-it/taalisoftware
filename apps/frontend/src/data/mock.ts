export type Organization = { id: string; name: string; industry: string; size: string; activeProjects: number; status: "فعال" | "در انتظار" };
export type Project = { id: string; name: string; organization: string; model: string; progress: number; status: "در حال اجرا" | "آماده شروع" | "در انتظار ارزیابی"; updatedAt: string };
export const organizations: Organization[] = [
{id:"ORG-001",name:"شرکت توسعه فناوری نجات",industry:"فناوری اطلاعات",size:"بزرگ",activeProjects:3,status:"فعال"},
{id:"ORG-002",name:"گروه صنعتی پارس",industry:"صنعتی",size:"بزرگ",activeProjects:2,status:"فعال"},
{id:"ORG-003",name:"سازمان مدیریت انرژی",industry:"خدمات عمومی",size:"متوسط",activeProjects:1,status:"فعال"},
{id:"ORG-004",name:"شرکت راهکارهای هوشمند",industry:"فناوری اطلاعات",size:"متوسط",activeProjects:0,status:"در انتظار"},
{id:"ORG-005",name:"هلدینگ پیشرو سلامت",industry:"سلامت",size:"بزرگ",activeProjects:1,status:"فعال"}
];
export const projects: Project[] = [
{id:"PRJ-1405-014",name:"ارزیابی تعالی سازمانی ۱۴۰۵",organization:"شرکت توسعه فناوری نجات",model:"EFQM 2025",progress:68,status:"در حال اجرا",updatedAt:"۱۴۰۵/۰۹/۲۵"},
{id:"PRJ-1405-011",name:"تدوین اظهارنامه تعالی",organization:"گروه صنعتی پارس",model:"EFQM 2025",progress:42,status:"در حال اجرا",updatedAt:"۱۴۰۵/۰۹/۲۳"},
{id:"PRJ-1405-008",name:"آمادگی ارزیابی",organization:"سازمان مدیریت انرژی",model:"EFQM 2020",progress:100,status:"در انتظار ارزیابی",updatedAt:"۱۴۰۵/۰۹/۲۰"},
{id:"PRJ-1405-006",name:"پروژه بهبود عملکرد",organization:"هلدینگ پیشرو سلامت",model:"EFQM 2025",progress:0,status:"آماده شروع",updatedAt:"۱۴۰۵/۰۹/۱۸"}
];