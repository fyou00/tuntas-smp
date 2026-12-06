import { calculateFinalGrade, type GradingPolicyType } from "@/lib/grading";
import { prisma } from "@/lib/prisma";

export interface EssayAnswerMonitorItem {
  questionId: string;
  orderIndex: number;
  promptHtml: string;
  imageUrl: string | null;
  rubricNote: string | null;
  maxPoints: number;
  essayAnswer: string | null;
  awardedPoints: number | null;
  graderNote: string | null;
}

export interface MonitorAttemptDetail {
  id: string;
  attemptNumber: number;
  status: "IN_PROGRESS" | "SUBMITTED" | "AUTO_SUBMITTED" | "GRADED";
  startedAtIso: string;
  submittedAtIso: string | null;
  mcqScore: number;
  essayScore: number;
  computedScore: number | null;
  tabSwitchCount: number;
  essayAnswers: EssayAnswerMonitorItem[];
}

export interface SessionMonitorRow {
  enrollmentId: string;
  studentId: string;
  nis: string;
  fullName: string;
  classId: string;
  className: string;
  initialScore: number | null;
  rawRemedialScore: number | null;
  finalScore: number | null;
  isPassed: boolean;
  enrollmentStatus: "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED" | "GRADED";
  needsInitialScore: boolean;
  attemptsCount: number;
  totalTabSwitches: number;
  latestCompletedAttempt: MonitorAttemptDetail | null;
  hasInProgressAttempt: boolean;
}

export interface SessionMonitorData {
  session: {
    id: string;
    title: string;
    description: string | null;
    subjectName: string;
    mode: "SCHEDULED" | "TAKE_HOME";
    status: "DRAFT" | "ACTIVE" | "CLOSED";
    kkm: number;
    gradingPolicy: GradingPolicyType;
    maxAttempts: number;
    durationMinutes: number | null;
    accessToken: string | null;
    showScoreToStudent: boolean;
    questionCount: number;
    mcqMaxPoints: number;
    essayMaxPoints: number;
    totalMaxPoints: number;
  };
  classes: Array<{ id: string; name: string }>;
  summary: {
    total: number;
    passed: number;
    failed: number;
    pendingEssay: number;
    inProgress: number;
    notStarted: number;
    needsInitialScore: number;
  };
  rows: SessionMonitorRow[];
}

export async function getSessionMonitorData(
  sessionId: string,
  teacherId: string,
  classIdFilter?: string
): Promise<SessionMonitorData | null> {
  const session = await prisma.remedialSession.findFirst({
    where: { id: sessionId, teacherId },
    include: {
      subject: { select: { name: true } },
      questions: {
        orderBy: { orderIndex: "asc" },
        select: {
          id: true,
          orderIndex: true,
          type: true,
          promptHtml: true,
          imageUrl: true,
          rubricNote: true,
          maxPoints: true,
        },
      },
      enrollments: {
        orderBy: [
          { student: { classGroup: { gradeLevel: "asc" } } },
          { student: { classGroup: { name: "asc" } } },
          { student: { fullName: "asc" } },
        ],
        include: {
          student: {
            select: {
              id: true,
              nis: true,
              fullName: true,
              classId: true,
              classGroup: { select: { name: true } },
            },
          },
          attempts: {
            orderBy: { attemptNumber: "desc" },
            include: {
              answers: {
                select: {
                  questionId: true,
                  essayAnswer: true,
                  awardedPoints: true,
                  graderNote: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!session) return null;

  let mcqMaxPoints = 0;
  let essayMaxPoints = 0;
  const essayQuestions = session.questions.filter((q) => q.type === "ESSAY");
  for (const q of session.questions) {
    if (q.type === "MCQ") mcqMaxPoints += q.maxPoints;
    else essayMaxPoints += q.maxPoints;
  }

  const classMap = new Map<string, string>();
  for (const enr of session.enrollments) {
    if (!classMap.has(enr.student.classId)) {
      classMap.set(enr.student.classId, enr.student.classGroup.name);
    }
  }
  const classes = Array.from(classMap.entries()).map(([id, name]) => ({ id, name }));

  const filteredEnrollments = classIdFilter
    ? session.enrollments.filter((e) => e.student.classId === classIdFilter)
    : session.enrollments;

  const summary = {
    total: filteredEnrollments.length,
    passed: 0,
    failed: 0,
    pendingEssay: 0,
    inProgress: 0,
    notStarted: 0,
    needsInitialScore: 0,
  };

  const rows: SessionMonitorRow[] = filteredEnrollments.map((enrollment) => {
    const totalTabSwitches = enrollment.attempts.reduce(
      (sum, att) => sum + att.tabSwitchCount,
      0
    );

    const hasInProgressAttempt = enrollment.attempts.some(
      (att) => att.status === "IN_PROGRESS"
    );

    const latestCompleted =
      enrollment.attempts.find((att) => att.status !== "IN_PROGRESS") ?? null;

    let needsInitialScore = false;
    if (enrollment.rawRemedialScore !== null) {
      const check = calculateFinalGrade({
        initialScore: enrollment.initialScore,
        rawRemedialScore: enrollment.rawRemedialScore,
        kkm: session.kkm,
        policy: session.gradingPolicy,
      });
      needsInitialScore = check.needsInitialScore;
    }

    if (needsInitialScore) summary.needsInitialScore += 1;
    if (enrollment.status === "NOT_STARTED") summary.notStarted += 1;
    else if (enrollment.status === "IN_PROGRESS") summary.inProgress += 1;
    else if (enrollment.status === "SUBMITTED") summary.pendingEssay += 1;
    else if (enrollment.status === "GRADED") {
      if (enrollment.isPassed) summary.passed += 1;
      else summary.failed += 1;
    }

    let latestCompletedAttempt: MonitorAttemptDetail | null = null;
    if (latestCompleted) {
      const answerByQ = new Map(
        latestCompleted.answers.map((a) => [a.questionId, a])
      );

      latestCompletedAttempt = {
        id: latestCompleted.id,
        attemptNumber: latestCompleted.attemptNumber,
        status: latestCompleted.status,
        startedAtIso: latestCompleted.startedAt.toISOString(),
        submittedAtIso: latestCompleted.submittedAt
          ? latestCompleted.submittedAt.toISOString()
          : null,
        mcqScore: latestCompleted.mcqScore,
        essayScore: latestCompleted.essayScore,
        computedScore: latestCompleted.computedScore,
        tabSwitchCount: latestCompleted.tabSwitchCount,
        essayAnswers: essayQuestions.map((eq) => {
          const ans = answerByQ.get(eq.id);
          return {
            questionId: eq.id,
            orderIndex: eq.orderIndex,
            promptHtml: eq.promptHtml,
            imageUrl: eq.imageUrl,
            rubricNote: eq.rubricNote,
            maxPoints: eq.maxPoints,
            essayAnswer: ans?.essayAnswer ?? null,
            awardedPoints: ans?.awardedPoints ?? null,
            graderNote: ans?.graderNote ?? null,
          };
        }),
      };
    }

    return {
      enrollmentId: enrollment.id,
      studentId: enrollment.student.id,
      nis: enrollment.student.nis,
      fullName: enrollment.student.fullName,
      classId: enrollment.student.classId,
      className: enrollment.student.classGroup.name,
      initialScore: enrollment.initialScore,
      rawRemedialScore: enrollment.rawRemedialScore,
      finalScore: enrollment.finalScore,
      isPassed: enrollment.isPassed,
      enrollmentStatus: enrollment.status,
      needsInitialScore,
      attemptsCount: enrollment.attempts.length,
      totalTabSwitches,
      latestCompletedAttempt,
      hasInProgressAttempt,
    };
  });

  return {
    session: {
      id: session.id,
      title: session.title,
      description: session.description,
      subjectName: session.subject.name,
      mode: session.mode,
      status: session.status,
      kkm: session.kkm,
      gradingPolicy: session.gradingPolicy,
      maxAttempts: session.maxAttempts,
      durationMinutes: session.durationMinutes,
      accessToken: session.accessToken,
      showScoreToStudent: session.showScoreToStudent,
      questionCount: session.questions.length,
      mcqMaxPoints,
      essayMaxPoints,
      totalMaxPoints: mcqMaxPoints + essayMaxPoints,
    },
    classes,
    summary,
    rows,
  };
}
