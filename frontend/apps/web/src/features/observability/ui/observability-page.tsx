import { ExternalLink, RefreshCw } from "lucide-react"
import {
  Button,
  buttonVariants,
} from "@ooiai/stackloom-ui/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@ooiai/stackloom-ui/components/ui/card"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@ooiai/stackloom-ui/components/ui/table"
import { ManagementPageHeader } from "@ooiai/stackloom-ui/components/topui/management-page-header"
import { SpinnerOverlay } from "@ooiai/stackloom-ui/components/topui/spinner-overlay"
import { useI18n } from "@/shared/i18n/provider"
import type { MonitoringTool } from "../api/observability.api"
import { useObservability } from "../model/use-observability"

const TOOL_LINKS = {
  grafana: [
    ["dashboards", "dashboards"],
    ["explore", "explore"],
    ["alerting", "alerting/list"],
    ["contacts", "alerting/notifications"],
    ["policies", "alerting/routes"],
    ["silences", "alerting/silences"],
  ],
  prometheus: [
    ["query", "query"],
    ["targets", "targets"],
    ["rules", "rules"],
    ["discovery", "service-discovery"],
  ],
} as const

export function ObservabilityPage({ tool }: { tool: MonitoringTool }) {
  const { t } = useI18n()
  const { query, allowed, accessLoading } = useObservability()
  // Never display cached privileged data after an access failure/revocation.
  const status = allowed && !query.isError ? query.data?.[tool] : undefined
  const title = tool === "grafana" ? "Grafana" : "Prometheus"
  const publicUrl = status?.public_url
  const state = !allowed
    ? "forbidden"
    : query.isError
      ? "requestFailed"
      : !status
        ? "loading"
        : !status.configured
          ? "unconfigured"
          : status.healthy
            ? "healthy"
            : "unavailable"
  return (
    <div className="relative flex flex-col gap-6">
      <SpinnerOverlay
        visible={accessLoading || (allowed && query.isPending)}
        delay={300}
      />
      <ManagementPageHeader
        title={title}
        description={t(`observability.${tool}Description`)}
        actions={
          <Button
            variant="outline"
            disabled={!allowed || query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw data-icon="inline-start" />
            {t("observability.refresh")}
          </Button>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>{t("observability.connection")}</CardTitle>
          <CardDescription>{t("observability.separateLogin")}</CardDescription>
        </CardHeader>
        <CardContent>
          <p role="status">
            {t(`observability.${accessLoading ? "loading" : state}`)}
          </p>
        </CardContent>
        {publicUrl && (
          <CardFooter className="flex flex-wrap gap-2">
            {TOOL_LINKS[tool].map(([label, path]) => (
              <a
                key={label}
                className={buttonVariants({ variant: "outline", size: "sm" })}
                href={new URL(path, `${publicUrl.replace(/\/$/, "")}/`).href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t(`observability.${label}`)}
                <ExternalLink data-icon="inline-end" />
              </a>
            ))}
          </CardFooter>
        )}
      </Card>
      {tool === "prometheus" && status && (
        <Card>
          <CardHeader>
            <CardTitle>{t("observability.targets")}</CardTitle>
            <CardDescription>{t("observability.targetsLimit")}</CardDescription>
          </CardHeader>
          <CardContent>
            {!query.data?.targets_available ? (
              <p role="status">{t("observability.targetsUnavailable")}</p>
            ) : !query.data.targets.length ? (
              <p>{t("observability.noTargets")}</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    {["job", "instance", "health", "lastScrape"].map((key) => (
                      <TableHead key={key}>
                        {t(`observability.${key}`)}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {query.data.targets.map((target, index) => (
                    <TableRow key={`${target.job}:${target.instance}:${index}`}>
                      <TableCell>{target.job}</TableCell>
                      <TableCell>{target.instance}</TableCell>
                      <TableCell>
                        {t(
                          `observability.${target.health === "up" ? "up" : target.health === "down" ? "down" : "unknown"}`,
                        )}
                      </TableCell>
                      <TableCell>{target.last_scrape || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
