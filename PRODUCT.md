# Product

<!-- impeccable:product-schema 1 -->

Product truth for design work on gurkcollectibles.com.au, read by the Impeccable design skill (`.claude/skills/impeccable`). Facts here come from the owner's decisions in the project, December 2026. Anything not confirmed is marked as open.

## Platform

web (phones first: most visitors arrive from Instagram and eBay on a phone)

## Users

- Pokémon TCG collectors and players in Australia, buying singles, graded slabs and sealed product, mostly on a phone.
- Parents and partners buying a gift for a collector, who don't know the terms (ETB, PSA 10) and need plain guidance.
- Existing eBay buyers of the same shop, who already trust the seller and want a cheaper, direct way to buy.

## Product Purpose

An online shop for one small Australian collectibles business, run by the owner from Grafton, NSW. It sells the owner's own stock directly, with Stripe checkout, as well as on eBay. Success is direct sales that cost less in fees than eBay, and repeat buyers.

## Positioning

A real Aussie collector, not a warehouse: honest condition notes, fair prices set from recent sold prices, careful packing, and messages answered by the owner. Prices are in AUD and include GST. Posted from Grafton within 2 business days.

## Operating Context

- Stock lives in a Google Sheet; the site reads it through Apps Script. The owner has about an hour a day to run the shop.
- Most product pictures are official stock images, clearly labelled "Stock image". Real photos are available on request.
- Buyers often compare with eBay listings and big retailers before buying.

## Capabilities and Constraints

- Next.js 15 on Cloudflare Workers (OpenNext). Must not move to Next 16.
- Free tools only, unless the owner agrees to spend.
- Free postage over $199; Stripe checkout (card, Apple Pay, Google Pay, Afterpay when on).
- Never show cost, comps, notes or market value publicly.
- No Pokémon characters or other Pokémon IP in generated imagery.
- Don't fake reviews. Only real eBay buyer quotes may appear.
- Don't name the owner on the site as "founder" unless he confirms.
- The "Sell your cards" page must not promise or oversell.

## Brand Commitments

- Name: Gurk Collectibles (kept by the owner; don't propose renames).
- Current look: dark navy base, glassy panels, violet to cyan "holo" accent, gold for prices. Refine it rather than replace it unless the owner asks for a redesign.
- Voice: plain, friendly Australian English. Short sentences, no hype.

## Evidence on Hand

- Real eBay feedback: 100% positive, 259+ orders shipped (figures in `src/lib/site.ts`).
- Real eBay buyer quotes in `src/components/BuyerQuotes.tsx`.
- No owner photos or real product photography yet for most items (open: the owner adds photos over time).

## Product Principles

- Honest first: label stock images, state condition plainly, show postage and arrival dates before checkout.
- Phones first: the name, price and buy button should be visible without hunting.
- Restraint: one main call to action per screen; the cards are the colour, not the interface.

## Design skills and precedence

- `.claude/skills/impeccable` (Impeccable) is the main design skill.
- `.claude/skills/taste-copywriting` (from Leonxlnx/taste-skill, MIT) is for wording: buttons, headings, errors, product text.
- The full taste-skill design skill is not committed (about 120 MB with a Stop hook). Install it in your own Claude account if wanted.
- Where they disagree, this file wins, then Impeccable, then taste-skill. For example, taste-skill says to avoid preset purple; the violet and holo look here is the shop's own identity and stays.
- Owner wording (the home headline, policy pages) is changed only when the owner asks.
