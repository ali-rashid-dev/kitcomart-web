import type { ElementType } from "react";
import {
  CheckCircle2,
  Clock,
  PackageCheck,
  RotateCcw,
  Truck,
  XCircle,
} from "lucide-react";
import type { OrderStatus } from "@/lib/orders/types";

export const STATUS_CONFIG: Record<
  OrderStatus,
  {
    label: string;
    bg: string;
    text: string;
    border: string;
    icon: ElementType;
  }
> = {
  placed: {
    label: "Placed",
    bg: "bg-amber-500/10 dark:bg-amber-500/20",
    text: "text-amber-700 dark:text-amber-300",
    border: "border-amber-500/30",
    icon: Clock,
  },
  packing: {
    label: "Packing",
    bg: "bg-amber-500/10 dark:bg-amber-500/20",
    text: "text-amber-700 dark:text-amber-300",
    border: "border-amber-500/30",
    icon: PackageCheck,
  },
  verifying: {
    label: "Verifying",
    bg: "bg-blue-500/10 dark:bg-blue-500/20",
    text: "text-blue-700 dark:text-blue-300",
    border: "border-blue-500/30",
    icon: Clock,
  },
  confirmed: {
    label: "Confirmed",
    bg: "bg-blue-500/10 dark:bg-blue-500/20",
    text: "text-blue-700 dark:text-blue-300",
    border: "border-blue-500/30",
    icon: CheckCircle2,
  },
  packed: {
    label: "Packed",
    bg: "bg-indigo-500/10 dark:bg-indigo-500/20",
    text: "text-indigo-700 dark:text-indigo-300",
    border: "border-indigo-500/30",
    icon: PackageCheck,
  },
  out_for_delivery: {
    label: "Out for Delivery",
    bg: "bg-purple-500/10 dark:bg-purple-500/20",
    text: "text-purple-700 dark:text-purple-300",
    border: "border-purple-500/30",
    icon: Truck,
  },
  delivered: {
    label: "Delivered",
    bg: "bg-success/10 dark:bg-success/20",
    text: "text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-500/30",
    icon: CheckCircle2,
  },
  cancelled: {
    label: "Cancelled",
    bg: "bg-rose-500/10 dark:bg-rose-500/20",
    text: "text-rose-700 dark:text-rose-300",
    border: "border-rose-500/30",
    icon: XCircle,
  },
  returned: {
    label: "Returned",
    bg: "bg-rose-500/10 dark:bg-rose-500/20",
    text: "text-rose-700 dark:text-rose-300",
    border: "border-rose-500/30",
    icon: RotateCcw,
  },
  received_by_seller: {
    label: "Received by Seller",
    bg: "bg-muted",
    text: "text-muted-foreground",
    border: "border-border",
    icon: CheckCircle2,
  },
};

