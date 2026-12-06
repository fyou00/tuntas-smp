import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const teacherPasswordHash = await bcrypt.hash("guru1234", 10);
  const studentPinHash = await bcrypt.hash("123456", 10);

  const ratna = await prisma.teacher.upsert({
    where: { email: "ratna@smpn1.sch.id" },
    update: {},
    create: {
      name: "Ratna Sari, S.Pd.",
      email: "ratna@smpn1.sch.id",
      passwordHash: teacherPasswordHash,
      role: "OWNER",
    },
  });

  const budi = await prisma.teacher.upsert({
    where: { email: "budi@smpn1.sch.id" },
    update: {},
    create: {
      name: "Budi Santoso, S.Pd.",
      email: "budi@smpn1.sch.id",
      passwordHash: teacherPasswordHash,
      role: "TEACHER",
    },
  });

  const mathSubject = await prisma.subject.upsert({
    where: {
      teacherId_name: {
        teacherId: ratna.id,
        name: "Matematika",
      },
    },
    update: {},
    create: {
      teacherId: ratna.id,
      name: "Matematika",
      defaultKkm: 75,
    },
  });

  await prisma.subject.upsert({
    where: {
      teacherId_name: {
        teacherId: budi.id,
        name: "IPA",
      },
    },
    update: {},
    create: {
      teacherId: budi.id,
      name: "IPA",
      defaultKkm: 75,
    },
  });

  const class8B = await prisma.classGroup.upsert({
    where: { name: "VIII-B" },
    update: {},
    create: {
      name: "VIII-B",
      gradeLevel: 8,
      academicYear: "2026/2027",
    },
  });

  const sampleStudents = [
    { nis: "20240812", fullName: "Dimas Pratama", initialScore: 55 },
    { nis: "20240815", fullName: "Siti Aisyah", initialScore: 62 },
    { nis: "20240819", fullName: "Rizky Saputra", initialScore: null },
    { nis: "20240821", fullName: "Nadia Putri", initialScore: 88 },
    { nis: "20240824", fullName: "Bagas Mahendra", initialScore: 48 },
    { nis: "20240827", fullName: "Fajar Nugroho", initialScore: 70 },
    { nis: "20240831", fullName: "Dewi Lestari", initialScore: 68 },
  ];

  const createdStudents: Record<string, string> = {};
  for (const s of sampleStudents) {
    const student = await prisma.student.upsert({
      where: { nis: s.nis },
      update: {},
      create: {
        classId: class8B.id,
        nis: s.nis,
        fullName: s.fullName,
        pinHash: studentPinHash,
      },
    });
    createdStudents[s.nis] = student.id;
  }

  const existingSession = await prisma.remedialSession.findFirst({
    where: {
      teacherId: ratna.id,
      title: "PTS Matematika — Bab Aljabar",
    },
  });

  if (!existingSession) {
    const now = new Date();
    const endAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const session = await prisma.remedialSession.create({
      data: {
        teacherId: ratna.id,
        subjectId: mathSubject.id,
        title: "PTS Matematika — Bab Aljabar",
        description: "Ujian ulang materi penyederhanaan aljabar dan keliling bangun datar.",
        mode: "SCHEDULED",
        status: "ACTIVE",
        kkm: 75,
        gradingPolicy: "MAX_KKM",
        maxAttempts: 2,
        durationMinutes: 30,
        startAt: now,
        endAt,
        accessToken: "84K29M",
        shuffleQuestions: true,
        shuffleOptions: true,
        trackTabSwitch: true,
        showScoreToStudent: true,
      },
    });

    await prisma.question.createMany({
      data: [
        {
          sessionId: session.id,
          orderIndex: 1,
          type: "MCQ",
          promptHtml: "Hasil penyederhanaan dari 3(2x - 4) + 5x adalah ...",
          optionsJson: [
            { key: "A", text: "11x - 4" },
            { key: "B", text: "11x - 12" },
            { key: "C", text: "6x - 12" },
            { key: "D", text: "10x - 4" },
          ],
          correctOptionKey: "B",
          maxPoints: 40,
          explanationText: "3(2x - 4) + 5x = 6x - 12 + 5x = 11x - 12.",
        },
        {
          sessionId: session.id,
          orderIndex: 2,
          type: "MCQ",
          promptHtml:
            "Persegi panjang memiliki panjang (2x + 3) cm dan lebar (x - 1) cm dengan keliling 44 cm. Nilai x yang memenuhi adalah ...",
          optionsJson: [
            { key: "A", text: "5" },
            { key: "B", text: "7" },
            { key: "C", text: "9" },
            { key: "D", text: "11" },
          ],
          correctOptionKey: "B",
          maxPoints: 40,
          explanationText: "2((2x + 3) + (x - 1)) = 44 -> 3x + 2 = 22 -> x = 7.",
        },
        {
          sessionId: session.id,
          orderIndex: 3,
          type: "ESSAY",
          promptHtml:
            "Tuliskan langkah perhitungan lengkap untuk menentukan luas persegi panjang pada soal nomor 2 setelah nilai x ditemukan.",
          maxPoints: 20,
          rubricNote: "x = 7 (5 poin), p = 17 & l = 6 (5 poin), luas = 102 cm2 (10 poin).",
        },
      ],
    });

    const remedialParticipants = sampleStudents.filter(
      (s) => s.initialScore === null || s.initialScore < 75
    );

    await prisma.remedialEnrollment.createMany({
      data: remedialParticipants.map((s) => ({
        sessionId: session.id,
        studentId: createdStudents[s.nis],
        initialScore: s.initialScore,
        status: "NOT_STARTED",
      })),
    });
  }

  console.log("Seed Tuntas SMP selesai.");
}

main()
  .catch((err) => {
    console.error("Gagal menjalankan seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
