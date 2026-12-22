"use client";

import type { Meta, StoryObj } from "@storybook/react";

import { Waitlist } from "../../components/flow/waitlist";

const meta = {
  title: "User Authentication/Waitlist",
  component: Waitlist,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "Email registration directly on your page. The address joins the environment's Authdog waitlist without a redirect. Your site's origin must be allowed by the identity service. Submitting in these stories fails on purpose: `id.example.com` does not exist.",
      },
    },
  },
  args: {
    identityHost: "https://id.example.com",
    environmentId: "your-environment-id",
  },
  render: (args) => (
    <div className="w-[min(28rem,90vw)]">
      <Waitlist {...args} />
    </div>
  ),
} satisfies Meta<typeof Waitlist>;

export default meta;

type Story = StoryObj<typeof Waitlist>;

export const Default: Story = {};

export const Restyled: Story = {
  args: {
    submitLabel: "Request an invite",
    appearance: {
      elements: {
        form: "p-[5px] border-black/15 focus-within:border-[#0a6ad0] focus-within:ring-4 focus-within:ring-[#0a6ad0]/20",
        input: "pl-5",
        button: "bg-[#0a6ad0] hover:bg-[#0a6ad0]/90",
      },
    },
  },
};
