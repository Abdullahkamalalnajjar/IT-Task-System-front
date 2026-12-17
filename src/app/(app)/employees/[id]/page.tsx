"use client";

import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/types";
import { EmployeeProfileView } from "@/components/work/employee-profile";

export default function EmployeePage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  // The API decides who may see whom; an employee opening someone else's profile gets the access-denied view.
  return <EmployeeProfileView key={id} id={id} backHref={can(PERMISSIONS.employeesReadAll) ? "/employees" : undefined} />;
}
