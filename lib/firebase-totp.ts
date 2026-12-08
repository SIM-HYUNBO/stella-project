import { getMultiFactorResolver, TotpMultiFactorGenerator, type Auth, type MultiFactorError } from "firebase/auth";

export function firebaseTotpChallenge(auth: Auth, error: unknown) {
  if ((error as { code?: string })?.code !== "auth/multi-factor-auth-required") return null;
  const resolver = getMultiFactorResolver(auth, error as MultiFactorError);
  const factor = resolver.hints.find(hint => hint.factorId === TotpMultiFactorGenerator.FACTOR_ID);
  if (!factor) throw Error("이 계정에는 다른 추가 인증 수단이 설정돼 있어요.");
  return async (code: string) =>
    (await resolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(factor.uid, code))).user;
}
