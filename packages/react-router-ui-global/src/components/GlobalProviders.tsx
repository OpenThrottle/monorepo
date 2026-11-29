import type { ChatProviderProps } from '@openthrottle/react-router-chat';
import { ChatProvider } from '@openthrottle/react-router-chat';
import {
  SidebarProvider,
  TooltipProvider,
} from '@openthrottle/react-router-shadcn';
import * as React from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';

import { LegacyChatTurnProvider } from './LegacyChatTurnProvider';

/**
 * @description A fully host-owned chat surface (streaming messages + the seven-control
 * toolbar via {@link ChatProviderProps.composer}) injected into the header
 * {@link ChatProvider}. It is exactly the ChatProvider inputs minus `children`.
 */
export type GlobalChatSurface = Omit<ChatProviderProps, 'children'>;

export interface GlobalProvidersProps extends React.PropsWithChildren {
  /**
   * Inject a host-owned chat surface (streaming messages + toolbar). When
   * provided, it drives the header ChatProvider directly; when omitted,
   * GlobalProviders falls back to the legacy useChatTurnFetcher
   * (send-agent-message) provider gated by {@link chatPersist}.
   */
  readonly chat?: GlobalChatSurface;
  /**
   * When true, the legacy chat provider POSTs `persist=true` and hydrates from
   * server-backed conversation history on mount. Ignored when {@link chat} is
   * supplied.
   */
  readonly chatPersist?: boolean;
}

export const GlobalProviders = (
  props: GlobalProvidersProps,
): React.ReactElement => {
  const { chat, chatPersist = false, children } = props;

  // Hooks

  // Setup

  // Handlers

  // Markup
  const renderChatProvider = () => {
    if (chat) {
      return <ChatProvider {...chat}>{children}</ChatProvider>;
    }

    return (
      <LegacyChatTurnProvider chatPersist={chatPersist}>
        {children}
      </LegacyChatTurnProvider>
    );
  };

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <DndProvider backend={HTML5Backend}>
      <SidebarProvider>
        <TooltipProvider>{renderChatProvider()}</TooltipProvider>
      </SidebarProvider>
    </DndProvider>
  );
};
