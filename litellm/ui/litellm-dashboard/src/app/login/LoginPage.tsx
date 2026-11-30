"use client";

import { useLogin } from "@/app/(dashboard)/hooks/login/useLogin";
import { useUIConfig } from "@/app/(dashboard)/hooks/uiConfig/useUIConfig";
import LoadingScreen from "@/components/common_components/LoadingScreen";
import {
  exchangeLoginCode,
  getProxyBaseUrl,
  getRuntimeBackendBaseUrl,
  switchToWorkerUrl,
  type LiteLLMWellKnownUiConfig,
  type WorkerInfo,
} from "@/components/networking";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/shared/Alert";
import { PasswordInput } from "@/components/shared/PasswordInput";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { FormField } from "@/components/shared/form/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { UiLoadingSpinner } from "@/components/ui/ui-loading-spinner";
import { useZodForm } from "@/lib/forms/useZodForm";
import { clearTokenCookies, getCookieFromDocument } from "@/utils/cookieUtils";
import { isJwtExpired } from "@/utils/jwtUtils";
import { consumeReturnUrl, getLoginUrl, getReturnUrl, isValidReturnUrl } from "@/utils/returnUrlUtils";
import { navigateToUiPage } from "@/utils/uiNavigation";
import { CircleAlert, Info, TriangleAlert, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Trans, useTranslation } from "react-i18next";
import { z } from "zod";
import { useWorker } from "@/hooks/useWorker";
import i18n from "@/i18n/i18n";
import { uiHref } from "@/utils/uiHref";
import { productNames } from "@/i18n/untranslated/productNames";

const loginSchema = z.object({
  username: z.string().min(1, { error: () => i18n.t("login.schema.usernameRequired") }),
  password: z.string().min(1, { error: () => i18n.t("login.schema.passwordRequired") }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src={uiHref("assets/logos/shihao_monogram.png")}
      alt=""
      aria-hidden
      className={className ?? "h-12 w-12 rounded-2xl shadow-sm"}
    />
  );
}

function LoginLogo() {
  return (
    <div className="flex items-center gap-3">
      <BrandMark className="h-10 w-10 rounded-xl" />
      <span className="font-brand text-xl font-semibold tracking-tight text-foreground">{productNames.liteLLM}</span>
    </div>
  );
}

function SsoEnabledNotice() {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return null;
  }

  return (
    <Alert variant="info" className="mt-4">
      <Info />
      <AlertTitle>
        <Trans
          i18nKey="login.ssoNotice.title"
          components={{
            setting: (
              <code className="bg-muted px-1 py-0.5 rounded-sm text-xs">AUTO_REDIRECT_UI_LOGIN_TO_SSO=true</code>
            ),
          }}
        />
      </AlertTitle>
      <AlertAction>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("login.ssoNotice.close")}
          onClick={() => setDismissed(true)}
        >
          <X className="size-4" />
        </Button>
      </AlertAction>
    </Alert>
  );
}

function LoginFormBody({
  form,
  uiConfig,
  workers,
  selectedWorkerId,
  setSelectedWorkerId,
  workerFieldId,
  isLoginLoading,
  error,
  handleSubmit,
}: {
  form: UseFormReturn<LoginFormValues>;
  uiConfig: LiteLLMWellKnownUiConfig | undefined;
  workers: WorkerInfo[];
  selectedWorkerId: string | null;
  setSelectedWorkerId: (value: string | null) => void;
  workerFieldId: string;
  isLoginLoading: boolean;
  error: string | null;
  handleSubmit: (values: LoginFormValues) => void;
}) {
  const { t } = useTranslation();

  return (
    <TooltipProvider>
      <div className="flex w-full flex-col gap-5">
        <div className="space-y-2">
          <h1 className="font-brand text-3xl font-semibold tracking-tight text-foreground">{t("login.form.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("login.form.subtitle")}</p>
        </div>

        {!uiConfig?.hide_default_credentials_hint && (
          <Alert variant="info">
            <Info />
            <AlertTitle>{t("login.form.defaultCredentials.title")}</AlertTitle>
            <AlertDescription>
              <p className="text-sm">
                <Trans
                  i18nKey="login.form.defaultCredentials.body"
                  components={{
                    username: <code className="bg-muted px-1 py-0.5 rounded-sm text-xs">admin</code>,
                    masterkey: <code className="bg-muted px-1 py-0.5 rounded-sm text-xs">MASTER_KEY</code>,
                  }}
                />
              </p>
            </AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert variant="error">
            <CircleAlert />
            <AlertTitle>{error}</AlertTitle>
          </Alert>
        )}

        <form onSubmit={form.handleSubmit(handleSubmit)}>
          <FieldGroup>
            {uiConfig?.is_control_plane && workers.length > 0 && (
              <Field>
                <FieldLabel htmlFor={workerFieldId}>{t("login.form.worker.label")}</FieldLabel>
                <Select
                  items={workers.map((worker) => ({ label: worker.name, value: worker.worker_id }))}
                  value={selectedWorkerId}
                  onValueChange={(value: string | null) => setSelectedWorkerId(value)}
                >
                  <SelectTrigger id={workerFieldId} className="h-10 w-full">
                    <SelectValue placeholder={t("login.form.worker.placeholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {workers.map((worker) => (
                      <SelectItem key={worker.worker_id} value={worker.worker_id}>
                        {worker.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            <FormField control={form.control} name="username" label={t("login.form.username.label")}>
              {({ ref, ...field }) => (
                <Input
                  {...field}
                  ref={ref}
                  placeholder={t("login.form.username.placeholder")}
                  autoComplete="username"
                  disabled={isLoginLoading}
                  className="h-10 rounded-md"
                />
              )}
            </FormField>

            <FormField control={form.control} name="password" label={t("login.form.password.label")}>
              {({ ref, ...field }) => (
                <PasswordInput
                  {...field}
                  ref={ref}
                  placeholder={t("login.form.password.placeholder")}
                  autoComplete="current-password"
                  disabled={isLoginLoading}
                  groupClassName="h-10"
                />
              )}
            </FormField>

            <Button type="submit" size="lg" disabled={isLoginLoading} className="w-full">
              {isLoginLoading && (
                <UiLoadingSpinner className="size-4" role="img" aria-label={t("login.form.loading")} />
              )}
              {isLoginLoading ? t("login.form.submitting") : t("login.form.submit")}
            </Button>

            {!uiConfig?.sso_configured ? (
              <Tooltip>
                <TooltipTrigger render={<span className="block w-full" />}>
                  <Button type="button" variant="outline" size="lg" disabled className="w-full">
                    {t("login.form.sso")}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t("login.form.ssoUnavailable")}</TooltipContent>
              </Tooltip>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={isLoginLoading || (!!selectedWorkerId && workers.length === 0)}
                onClick={() => {
                  const selectedWorker = workers.find((w) => w.worker_id === selectedWorkerId);
                  if (selectedWorker) {
                    localStorage.setItem("litellm_selected_worker_id", selectedWorkerId!);
                    switchToWorkerUrl(selectedWorker.url);
                  }
                  const ssoBase = selectedWorker?.url ?? getProxyBaseUrl();
                  const returnTo = encodeURIComponent(getLoginUrl(window.location.origin));
                  window.location.assign(`${ssoBase}/sso/key/generate?return_to=${returnTo}`);
                }}
                className="w-full"
              >
                {t("login.form.sso")}
              </Button>
            )}
          </FieldGroup>
        </form>
        {uiConfig?.sso_configured && <SsoEnabledNotice />}
      </div>
    </TooltipProvider>
  );
}

function LoginPageContent() {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  const { data: uiConfig, isLoading: isConfigLoading } = useUIConfig();
  const loginMutation = useLogin();
  const { workers, selectWorker } = useWorker();
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);
  const workerFieldId = useId();
  const form = useZodForm(loginSchema, { defaultValues: { username: "", password: "" } });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const workerParam = params.get("worker");
    if (workerParam) {
      setSelectedWorkerId(workerParam);
    }
  }, []);

  useEffect(() => {
    if (isConfigLoading) {
      return;
    }

    if (uiConfig && uiConfig.admin_ui_disabled) {
      setIsLoading(false);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const rawSsoCode = params.get("code");
    const ssoCode = rawSsoCode && /^[a-zA-Z0-9._~+/=-]+$/.test(rawSsoCode) ? rawSsoCode : null;
    if (ssoCode) {
      const rawWorkerUrl = localStorage.getItem("litellm_worker_url");
      const workerUrl = rawWorkerUrl && /^https?:\/\/.+/.test(rawWorkerUrl) ? rawWorkerUrl : null;
      exchangeLoginCode(ssoCode, workerUrl).then(() => {
        params.delete("code");
        const cleanSearch = params.toString();
        window.history.replaceState(null, "", window.location.pathname + (cleanSearch ? `?${cleanSearch}` : ""));
        window.location.replace("/ui/?login=success");
      });
      return;
    }

    const switchingWorker = params.has("worker");
    if (switchingWorker && uiConfig?.is_control_plane) {
      clearTokenCookies();
      setIsLoading(false);
      return;
    }

    const rawToken = getCookieFromDocument("token");
    if (rawToken && !isJwtExpired(rawToken)) {
      navigateToUiPage(consumeReturnUrl(getRuntimeBackendBaseUrl()) ?? "/ui", true);
      return;
    }

    if (uiConfig && uiConfig.auto_redirect_to_sso) {
      const returnUrl = getReturnUrl();
      let ssoUrl = `${getProxyBaseUrl()}/sso/key/generate`;
      if (returnUrl && isValidReturnUrl(returnUrl)) {
        ssoUrl += `?redirect_to=${encodeURIComponent(returnUrl)}`;
      }
      window.location.assign(ssoUrl);
      return;
    }

    setIsLoading(false);
  }, [isConfigLoading, uiConfig]);

  const handleSubmit = ({ username, password }: LoginFormValues) => {
    const selectedWorker = workers.find((w) => w.worker_id === selectedWorkerId);
    if (selectedWorker) {
      switchToWorkerUrl(selectedWorker.url);
    }

    loginMutation.mutate(
      { username, password, useV3: !!selectedWorker },
      {
        onSuccess: (data) => {
          if (selectedWorker) {
            selectWorker(selectedWorker.worker_id);
            navigateToUiPage("/ui/?login=success");
          } else {
            navigateToUiPage(consumeReturnUrl(getRuntimeBackendBaseUrl()) ?? data.redirect_url);
          }
        },
        onError: () => {
          if (selectedWorker) {
            switchToWorkerUrl(null);
          }
        },
      },
    );
  };

  const error = loginMutation.error instanceof Error ? loginMutation.error.message : null;
  const isLoginLoading = loginMutation.isPending;

  if (isConfigLoading || isLoading) {
    return <LoadingScreen />;
  }

  if (uiConfig && uiConfig.admin_ui_disabled) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-6">
        <div className="w-full max-w-md space-y-6 rounded-2xl border border-border bg-card p-8 shadow-sm">
          <LoginLogo />
          <Alert variant="warning">
            <TriangleAlert />
            <AlertTitle>{t("login.adminDisabled.title")}</AlertTitle>
            <AlertDescription>
              <p className="text-sm">{t("login.adminDisabled.description")}</p>
              <p className="mt-2 text-sm">
                <code className="bg-muted px-1 py-0.5 rounded-sm text-xs">DISABLE_ADMIN_UI=False</code>
              </p>
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  const formProps = {
    form,
    uiConfig,
    workers,
    selectedWorkerId,
    setSelectedWorkerId,
    workerFieldId,
    isLoginLoading,
    error,
    handleSubmit,
  };

  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-2">
      <aside className="login-brand-panel relative hidden overflow-hidden text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="relative z-raised flex items-center gap-3">
          <BrandMark className="h-11 w-11 rounded-2xl ring-1 ring-white/20" />
          <span className="font-brand text-lg font-semibold tracking-tight">{productNames.liteLLM}</span>
        </div>
        <div className="relative z-raised max-w-md space-y-5">
          <p className="font-brand text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
            {productNames.liteLLM}
          </p>
          <p className="text-base leading-relaxed text-primary-foreground/80">{t("login.form.subtitle")}</p>
          <div className="flex gap-2 pt-2">
            <span className="h-1.5 w-10 rounded-full bg-[var(--brand-amber)]" />
            <span className="h-1.5 w-6 rounded-full bg-[var(--brand-teal)]" />
          </div>
        </div>
        <p className="relative z-raised text-xs text-primary-foreground/55">AI Gateway</p>
      </aside>

      <main className="flex min-h-dvh flex-col justify-center px-6 py-12 sm:px-10 lg:px-16 xl:px-24">
        <div className="mx-auto w-full max-w-md space-y-8">
          <div className="lg:hidden">
            <LoginLogo />
          </div>
          <LoginFormBody {...formProps} />
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return <LoginPageContent />;
}
