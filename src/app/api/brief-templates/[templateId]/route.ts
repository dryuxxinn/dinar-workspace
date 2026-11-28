import {
  archiveBriefTemplate,
  getBriefTemplateById,
  updateBriefTemplate,
} from "@/features/brief-templates";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ templateId: string }> }
) {
  try {
    const { templateId } = await params;
    const data = await getBriefTemplateById(templateId);
    return Response.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ templateId: string }> }
) {
  try {
    const { templateId } = await params;
    const body = await request.json();
    const data = await updateBriefTemplate(templateId, body);
    return Response.json(
      { data, meta: { message: "Template brief berhasil diperbarui." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ templateId: string }> }
) {
  try {
    const { templateId } = await params;
    const data = await archiveBriefTemplate(templateId);
    return Response.json(
      { data, meta: { message: "Template brief berhasil diarsipkan." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
