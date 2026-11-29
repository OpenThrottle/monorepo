import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@openthrottle/react-router-shadcn';
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';
import * as React from 'react';

import type { PromptDetailsFragment } from '~/__generated__/graphql';
import { githubOpenThrottleMainBlob } from '~/routing/agents/constants/githubOpenThrottleMainBlob';
import { buildPromptDebugSnapshotJson } from '~/routing/prompts/utils/buildPromptDebugSnapshotJson';
import { buildPromptMetadataRows } from '~/routing/prompts/utils/buildPromptMetadataRows';

export interface PromptDetailMetadataPanelProps {
  contentLength: number;
  /** Current editor buffer (use for fingerprint; may differ from API until save). */
  debugContent: string;
  prompt: PromptDetailsFragment;
}

/**
 * @description Debug-oriented versioning metadata (timestamps, ids, repo path) for
 * custom prompts.
 */
export const PromptDetailMetadataPanel = (
  props: PromptDetailMetadataPanelProps,
): React.ReactElement => {
  const { contentLength, debugContent, prompt } = props;

  // Hooks
  const [open, setOpen] = React.useState(false);

  // Setup
  const Chevron = open ? ChevronDown : ChevronRight;
  const filePath = prompt.filePath;

  const rows = buildPromptMetadataRows({ contentLength, debugContent, prompt });

  // Handlers
  const handleCopy = async (value: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // ignore
    }
  };

  const handleCopySnapshot = (): void => {
    void handleCopy(buildPromptDebugSnapshotJson(prompt, debugContent));
  };

  // Markup
  const details = (
    <CardContent className="space-y-3 pt-0">
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        {rows.map((row) => (
          <div className="min-w-0" key={row.label}>
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="font-mono text-xs break-all">{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => handleCopy(prompt.id)}
          size="sm"
          type="button"
          variant="outline"
        >
          Copy prompt ID
        </Button>
        <Button
          onClick={handleCopySnapshot}
          size="sm"
          type="button"
          variant="outline"
        >
          Copy debug snapshot (JSON)
        </Button>
        {filePath && (
          <Button
            onClick={() => handleCopy(filePath)}
            size="sm"
            type="button"
            variant="outline"
          >
            Copy filePath
          </Button>
        )}
        {filePath && (
          <Button asChild={true} size="sm" type="button" variant="secondary">
            <a
              href={githubOpenThrottleMainBlob(filePath)}
              rel="noreferrer"
              target="_blank"
            >
              <ExternalLink className="mr-1 h-3.5 w-3.5" />
              View file on GitHub
            </a>
          </Button>
        )}
      </div>
    </CardContent>
  );

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <Card
    // className="border-dashed bg-muted/30"
    >
      <CardHeader className="py-3 pb-2">
        <button
          className="flex w-full items-center gap-2 text-left"
          onClick={() => setOpen((v) => !v)}
          type="button"
        >
          <Chevron className="h-4 w-4 shrink-0" />
          <div>
            <CardTitle className="text-sm">
              Prompt versioning &amp; debug
            </CardTitle>
            <CardDescription className="text-xs">
              Compare with Git history for the same <code>filePath</code>; API
              stores <code>updatedAt</code> when content changes in the portal.
              Fingerprint helps spot unsaved drift vs the last loaded document.
            </CardDescription>
          </div>
        </button>
      </CardHeader>

      {open ? details : null}
    </Card>
  );
};
