// Giữ đích đến nếu tự đăng nhập thất bại và bệnh nhân đăng nhập lại thủ công.
let pending: { path: string; userId: number } | null = null;

export function setPostAuthRedirect(path: string, userId: number) {
  pending = { path, userId };
}

export function peekPostAuthRedirect(userId: number): string | null {
  return pending?.userId === userId ? pending.path : null;
}

export function consumePostAuthRedirect() {
  pending = null;
}
