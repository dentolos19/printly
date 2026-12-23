import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "#/lib/utils";

/** Renders a message's Markdown. Pictures stay out, because loading one would tell its host who read the message. */
export function MessageContent({ children, className }: { children: string; className?: string }) {
  return (
    <div
      className={cn(
        "min-w-0 text-sm leading-relaxed wrap-anywhere *:first:mt-0 *:last:mb-0",
        "[&_a]:font-medium [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:no-underline",
        "[&_code]:rounded [&_code]:bg-current/10 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs",
        "[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-current/10 [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0",
        "[&_:is(h1,h2,h3,h4,h5,h6)]:mt-3 [&_:is(h1,h2,h3,h4,h5,h6)]:mb-1 [&_:is(h1,h2,h3,h4,h5,h6)]:font-semibold",
        "[&_li]:my-0.5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_p]:whitespace-pre-wrap [&_strong]:font-semibold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5",
        "[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-current/30 [&_blockquote]:pl-3",
        "[&_:is(td,th)]:border [&_:is(td,th)]:border-current/20 [&_:is(td,th)]:px-2 [&_:is(td,th)]:py-1 [&_table]:my-2 [&_table]:block [&_table]:overflow-x-auto [&_th]:text-left",
        className,
      )}
    >
      <ReactMarkdown
        components={{
          a: ({ children, href }) => (
            <a href={href} rel="noopener noreferrer" target="_blank">
              {children}
            </a>
          ),
        }}
        disallowedElements={["img"]}
        remarkPlugins={[remarkGfm]}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
