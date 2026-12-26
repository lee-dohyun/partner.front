"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AdminShell, Nav, type AdminNavSection } from "@posselect/ui";

const GUIDE_URL = "https://www.posselect.com/guide?audience=partner";

function PackageIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
      <path d="M12 3l9 5v8l-9 5-9-5V8z" />
      <path d="M3 8l9 5 9-5M12 13v8" />
    </svg>
  );
}

function PlusSquareIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
      <rect x={3} y={3} width={18} height={18} rx={2} />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

function MessageIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
      <path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z" />
    </svg>
  );
}

const PARTNER_SECTIONS: AdminNavSection[] = [
  {
    title: "상품",
    items: [
      { label: "내 상품", href: "/partner/products", icon: <PackageIcon />, exact: true },
      { label: "상품 등록", href: "/partner/products/new", icon: <PlusSquareIcon /> },
    ],
  },
  {
    title: "고객 소통",
    items: [
      { label: "상품 Q&A", href: "/partner/questions", icon: <MessageIcon /> },
      { label: "리뷰 관리", href: "/partner/reviews", icon: <StarIcon /> },
    ],
  },
];

export default function PartnerChrome({
  signedIn,
  children,
}: {
  signedIn: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/";

  if (!signedIn || pathname === "/login" || pathname === "/signup") {
    return (
      <>
        <div className="max-w-5xl mx-auto" style={{ borderBottom: "1px solid var(--color-divider)" }}>
          <Nav brand="파트너센터">
            <a href={GUIDE_URL} target="_blank" rel="noopener noreferrer">
              사용 설명서
            </a>
            {!signedIn && <Link href="/login">로그인</Link>}
          </Nav>
        </div>
        {children}
      </>
    );
  }

  return (
    <AdminShell
      brand="파트너센터"
      sections={PARTNER_SECTIONS}
      currentPath={pathname}
      linkComponent={Link}
      account={
        <div className="flex items-center gap-4 text-sm">
          <a href={GUIDE_URL} target="_blank" rel="noopener noreferrer">
            사용 설명서
          </a>
          <form action="/api/logout" method="post" style={{ display: "inline" }}>
            <button type="submit" className="nav-link-button">
              로그아웃
            </button>
          </form>
        </div>
      }
    >
      {children}
    </AdminShell>
  );
}
