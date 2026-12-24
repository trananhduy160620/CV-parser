import type { SectionName } from "../cv/cv.schema.js";
import { fold } from "./text.js";

export type HeadingKind = SectionName | "other";

/** Section titles in English and Vietnamese, folded and with everything but letters removed. */
const HEADINGS: Record<HeadingKind, string[]> = {
    contact: [
        ...["contact", "contactdetails", "contactinformation", "contactinfo", "contactme"],
        ...["personaldetails", "personalinformation", "personalinfo"],
        ...["lienhe", "thongtinlienhe", "thongtincanhan"],
    ],
    summary: [
        ...["summary", "professionalsummary", "careersummary", "executivesummary", "profile"],
        ...["professionalprofile", "personalprofile", "aboutme", "about", "objective"],
        ...[
            "careerobjective",
            "careerobjectives",
            "careergoal",
            "careergoals",
            "personalstatement",
        ],
        ...["summaryofqualifications", "overview", "introduction"],
        ...["tomtat", "gioithieu", "gioithieubanthan", "vebanthan", "vetoi", "muctieu"],
        ...["muctieunghenghiep", "tongquan"],
    ],
    experience: [
        ...["experience", "experiences", "workexperience", "workexperiences", "workhistory"],
        ...["professionalexperience", "employmenthistory", "employment", "careerhistory"],
        ...["relevantexperience", "workingexperience", "workingexperiences", "jobexperience"],
        ...["industryexperience", "internshipexperience", "internships", "internship"],
        ...["kinhnghiem", "kinhnghiemlamviec", "kinhnghiemchuyenmon", "quatrinhlamviec"],
        ...["quatrinhcongtac", "kinhnghiemnghenghiep", "lichsulamviec"],
    ],
    education: [
        ...["education", "educations", "educationandtraining", "educationtraining"],
        ...["academicbackground", "educationalbackground", "educationbackground", "qualifications"],
        ...["academicqualifications", "academichistory", "academiceducation"],
        ...["hocvan", "quatrinhhoctap", "trinhdohocvan", "giaoduc", "quatrinhdaotao", "daotao"],
    ],
    skills: [
        ...["skills", "skill", "technicalskills", "technicalskill", "keyskills", "coreskills"],
        ...["professionalskills", "corecompetencies", "competencies", "areasofexpertise"],
        ...["expertise", "technologies", "techstack", "technicalexpertise", "technicalproficiency"],
        ...["skillsandtools", "skillstools", "skillsandtechnologies", "skillstechnologies"],
        ...["toolsandtechnologies", "softskills", "hardskills", "skillsandexpertise", "skillset"],
        ...["skillssummary", "technicalskillsandtools", "programmingskills", "itskills"],
        ...["kynang", "kinang", "kynangchuyenmon", "kynangmem", "kynangkythuat", "cackynang"],
        ...["kynangcongnghe", "congnghe", "nangluc"],
    ],
    projects: [
        ...["projects", "project", "personalprojects", "selectedprojects", "keyprojects"],
        ...["academicprojects", "sideprojects", "projectexperience", "projectexperiences"],
        ...["featuredprojects", "notableprojects", "relevantprojects", "personalproject"],
        ...["highlightedprojects", "professionalprojects", "recentprojects", "portfolio"],
        ...["duan", "cacduan", "duancanhan", "duandathamgia", "duantieubieu", "duannoibat"],
        ...["cacduandathamgia", "kinhnghiemduan"],
    ],
    other: [
        ...[
            "certifications",
            "certification",
            "certificates",
            "certificate",
            "languages",
            "language",
        ],
        ...["certificationsandtraining", "certificationsandcourses", "courses", "training"],
        ...[
            "licensesandcertifications",
            "licensescertifications",
            "coursework",
            "relevantcoursework",
        ],
        ...["awards", "award", "honors", "honorsandawards", "honorsawards", "awardsandhonors"],
        ...["awardsandachievements", "awardsandcertifications", "certificationsandawards"],
        ...["achievements", "accomplishments", "interests", "hobbies", "hobbiesandinterests"],
        ...[
            "interestsandhobbies",
            "references",
            "reference",
            "referees",
            "publications",
            "patents",
        ],
        ...["activities", "extracurricularactivities", "volunteer", "volunteering", "leadership"],
        ...[
            "volunteerexperience",
            "volunteerwork",
            "volunteeringexperience",
            "additionalinformation",
        ],
        ...["leadershipandactivities", "opensource", "opensourcecontributions", "conferences"],
        ...["additional", "memberships", "socialactivities", "strengths"],
        ...["chungchi", "bangcap", "chungchivabangcap", "bangcapchungchi", "ngoaingu", "ngonngu"],
        ...["giaithuong", "danhhieuvagiaithuong", "thanhtich", "thanhtuu", "sothich", "hoatdong"],
        ...["hoatdongngoaikhoa", "hoatdongxahoi", "hoatdongtinhnguyen", "nguoithamchieu"],
        ...["nguoigioithieu", "thongtinthem", "khoahoc"],
    ],
};

const HEADING_KINDS = new Map(
    Object.entries(HEADINGS).flatMap(([kind, keys]) =>
        keys.map((key) => [key, kind as HeadingKind] as const),
    ),
);

/** Recognises a section title, including spaced-out ones such as "S K I L L S". */
export function matchHeading(text: string): HeadingKind | undefined {
    if (text.length > 60 || /[,;]/.test(text) || /:\s*\S/.test(text)) return undefined;
    const key = fold(text)
        .replace(/&/g, "and")
        .replace(/[^a-z]/g, "");
    return HEADING_KINDS.get(key);
}
