import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  cn,
} from '@openthrottle/react-router-shadcn';
import * as React from 'react';

import { KICKER_ICONS } from '~/routing/home/config/kicker-icons';
import { APEX_FAQ } from '~/routing/home/data/copy';

import { ApexHeading } from './ApexHeading';
import { ApexKicker } from './ApexKicker';
import { ApexSection } from './ApexSection';

export interface ApexFaqProps {
  readonly className?: string;
}

/**
 * @description The `#faq` section: its heading beside an accordion of the
 * questions people ask before installing. One answer open at a time.
 */
export const ApexFaq = (props: ApexFaqProps): React.ReactElement => {
  const { className } = props;

  // Hooks

  // Setup
  const { heading, kicker, questions } = APEX_FAQ;

  // Handlers

  // Markup
  const items = questions.map((item) => (
    <AccordionItem
      className="border-apex-paper/14 last:border-b-apex-paper/22 border-t border-b-0 py-1 last:border-b"
      key={item.question}
      value={item.question}
    >
      <AccordionTrigger className="text-apex-paper [&>svg]:text-apex-blue-light min-h-11 py-5 text-left text-[17px] font-semibold tracking-[-0.01em] hover:no-underline md:text-[19px]">
        {item.question}
      </AccordionTrigger>
      <AccordionContent className="text-apex-paper/70 max-w-[40em] pb-6 text-[16px] md:text-[16.5px]">
        {item.answer}
      </AccordionContent>
    </AccordionItem>
  ));

  // Life Cycle

  // 🔌 Short Circuit

  return (
    <ApexSection
      className={cn('pb-24 md:pb-32', className)}
      id="faq"
      innerClassName="flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-24"
    >
      <div className="flex min-w-0 flex-col gap-5 lg:flex-[1_1_300px]">
        <ApexKicker icon={KICKER_ICONS.faq}>{kicker}</ApexKicker>
        <ApexHeading level="h2">{heading}</ApexHeading>
      </div>
      <Accordion
        className="min-w-0 lg:flex-[1.6_1_520px]"
        collapsible={true}
        type="single"
      >
        {items}
      </Accordion>
    </ApexSection>
  );
};
