"use client";

import { useParams } from "next/navigation";
import { FormFiller } from "@/components/form/FormFiller";

export default function PublicFormPage() {
  const params = useParams<{ id: string }>();
  return <FormFiller formId={params.id} />;
}
