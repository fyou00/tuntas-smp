import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireTeacherApi } from "@/lib/auth-guards";
import { getQuestionBucketName, getSupabaseAdmin } from "@/lib/supabase";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(req: Request) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Unggahan harus berupa multipart/form-data." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Pilih berkas gambar terlebih dahulu." },
      { status: 400 }
    );
  }

  const ext = ALLOWED_MIME[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: "Format gambar harus JPG, PNG, atau WebP." },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Ukuran gambar maksimal 2 MB." },
      { status: 400 }
    );
  }

  let supabase;
  try {
    supabase = getSupabaseAdmin();
  } catch {
    return NextResponse.json(
      {
        error:
          "Penyimpanan gambar Supabase belum terkonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.",
      },
      { status: 503 }
    );
  }

  const bucket = getQuestionBucketName();
  const objectPath = `${actor.id}/${Date.now()}-${randomUUID()}.${ext}`;

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(objectPath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Supabase storage upload failed:", uploadError);
      return NextResponse.json(
        {
          error: `Gagal mengunggah gambar ke bucket "${bucket}": ${uploadError.message}`,
        },
        { status: 502 }
      );
    }

    const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
    return NextResponse.json({
      url: data.publicUrl,
      path: objectPath,
    });
  } catch (error) {
    console.error("Image upload error:", error);
    return NextResponse.json(
      { error: "Gagal mengunggah gambar soal." },
      { status: 500 }
    );
  }
}
