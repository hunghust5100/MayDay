let nextAuthRedirect: string | null = null;

/** Đặt đường dẫn điều hướng một lần sau khi đăng nhập thành công (tránh race khi SignedOutStack tự chuyển về `/`). */
export function setPostAuthRedirect(path: string | null) {
  nextAuthRedirect = path;
}

export function peekPostAuthRedirect(): string | null {
  return nextAuthRedirect;
}

export function consumePostAuthRedirect(): string | null {
  const target = nextAuthRedirect;
  nextAuthRedirect = null;
  return target;
}
