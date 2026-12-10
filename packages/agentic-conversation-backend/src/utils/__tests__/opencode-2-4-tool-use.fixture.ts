/**
 * @description A real `opencode run --standalone --format json --auto` stream from
 * opencode CLI 2.4.1 (model opencode/big-pickle), captured 2026-12-10 for OT plan
 * 01a24a0d. The prompt asked for `pwd` plus a read of note.txt, then a one-word
 * reply. The working directory is replaced with `/repo`.
 *
 * Note what changed from v1 (compare
 * `opencode-1-18-tool-use.fixture.ts`): the event names, `step_finish` cost and the
 * `tokens.cache` tree are unchanged, but a tool part has no `callID` (its `id` IS
 * the call id and the part id moved to `partID`), `bash` is now `shell`, and
 * `tokens` carries no `total`.
 */
export const OPENCODE_2_4_TOOL_USE_EVENTS: readonly unknown[] = [
  {
    part: {
      id: 'prt_2614e87ee0015w3wVJq9jmmHpx',
      messageID: 'msg_2614e822f0014UCiRxNSR6j9LF',
      sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
      snapshot: '640ba63b141ba35b527fee65e78140148c8d0a5b',
      type: 'step-start',
    },
    sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
    timestamp: 1796928866286,
    type: 'step_start',
  },
  {
    part: {
      id: 'call_58e883d0b28a4cab9efc3d7b',
      messageID: 'msg_2614e822f0014UCiRxNSR6j9LF',
      partID: 'prt_2614e88c5001oEOaBx8RdH1oWu',
      sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
      state: {
        input: {
          path: 'note.txt',
        },
        metadata: {
          content: [
            {
              text: 'Read file note.txt, lines 1-1\n1: hello',
              type: 'text',
            },
          ],
          metadata: {
            truncated: false,
          },
          providerCall: {
            executed: false,
          },
          providerResult: {
            executed: false,
          },
          rawInput: '{"path":"note.txt"}',
        },
        output: 'Read file note.txt, lines 1-1\n1: hello',
        status: 'completed',
        time: {
          end: 1796928866788,
          start: 1796928866501,
        },
        title: 'read',
      },
      tool: 'read',
      type: 'tool',
    },
    sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
    timestamp: 1796928866788,
    type: 'tool_use',
  },
  {
    part: {
      id: 'call_2700fba0583246549c6ce8c5',
      messageID: 'msg_2614e822f0014UCiRxNSR6j9LF',
      partID: 'prt_2614e87f3001jWxx4HmQCfG7M2',
      sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
      state: {
        input: {
          command: 'pwd',
        },
        metadata: {
          content: [
            {
              text: '/repo\n',
              type: 'text',
            },
          ],
          metadata: {
            exit: 0,
            status: 'completed',
            truncated: false,
          },
          providerCall: {
            executed: false,
          },
          providerResult: {
            executed: false,
          },
          rawInput: '{"command":"pwd"}',
        },
        output: '/repo\n',
        status: 'completed',
        time: {
          end: 1796928866910,
          start: 1796928866291,
        },
        title: 'shell',
      },
      tool: 'shell',
      type: 'tool',
    },
    sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
    timestamp: 1796928866910,
    type: 'tool_use',
  },
  {
    part: {
      cost: 0,
      id: 'prt_2614e8a6b001v40QqMrRaPO6jI',
      messageID: 'msg_2614e822f0014UCiRxNSR6j9LF',
      reason: 'tool-calls',
      sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
      snapshot: '640ba63b141ba35b527fee65e78140148c8d0a5b',
      tokens: {
        cache: {
          read: 2688,
          write: 0,
        },
        input: 7381,
        output: 67,
        reasoning: 0,
      },
      type: 'step-finish',
    },
    sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
    timestamp: 1796928866923,
    type: 'step_finish',
  },
  {
    part: {
      id: 'prt_2614e8dea001esAb9NLUdVbZy2',
      messageID: 'msg_2614e8a73001eYiYTKAvfn3Dph',
      sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
      snapshot: '640ba63b141ba35b527fee65e78140148c8d0a5b',
      type: 'step-start',
    },
    sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
    timestamp: 1796928867818,
    type: 'step_start',
  },
  {
    part: {
      id: 'prt_2614e8ded0014uYhw79YTHCEM0',
      messageID: 'msg_2614e8a73001eYiYTKAvfn3Dph',
      sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
      text: 'done',
      time: {
        end: 1796928867822,
        start: 1796928867821,
      },
      type: 'text',
    },
    sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
    timestamp: 1796928867822,
    type: 'text',
  },
  {
    part: {
      cost: 0,
      id: 'prt_2614e8dfd0011C97p4dbb59JwJ',
      messageID: 'msg_2614e8a73001eYiYTKAvfn3Dph',
      reason: 'stop',
      sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
      snapshot: '640ba63b141ba35b527fee65e78140148c8d0a5b',
      tokens: {
        cache: {
          read: 9984,
          write: 0,
        },
        input: 191,
        output: 3,
        reasoning: 0,
      },
      type: 'step-finish',
    },
    sessionID: 'ses_d9eb18438ffepMoDoiTdsjBSu9',
    timestamp: 1796928867837,
    type: 'step_finish',
  },
];
