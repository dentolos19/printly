# Product Specifications

## Purpose

Printly is a custom merchandise printing platform. Customers create artwork, place it on 3D models of products such as t-shirts, hoodies, and mugs, and order printed items. Community, messaging, and support features keep customers engaged and connected with staff.

## Users

- **Customers**: Users with the `User` role who design, order, and take part in the community.
- **Administrators**: Users with the `Admin` role who manage the catalog, inventory, orders, refunds, support, and community moderation.

## Core Features

### Accounts

- Users sign up and sign in with a password or with Google. The first Google sign-in to an account that was made with a password proves who owns the email, so it removes that password and signs out other sessions.
- Users manage their profile, privacy, and notification preferences, and can follow, block, and mute other users.

### Design Tools

- The designer is a 2D canvas editor with layers, colors, resizing, auto-save, and an unsaved-changes guard.
- The imprinter places designs and text on 3D product models, with a 2D view and print areas detected from each model.
- Users can generate images and text with AI. Prompts and images are checked against a copyright blocklist and an AI review before use.
- Saved designs and imprints appear in the user's library.

### Store

- Customers browse products and variants, add items to a cart, and check out.
- Orders progress from pending payment through paid, processing, shipped, and delivered, and can be cancelled.
- Customers can request refunds, which administrators approve or reject, and can ask again after a rejection.
- Prices are charged in Singapore dollars.

### Community

- Users publish posts with images and tags, and comment, react, bookmark, and share.
- Users can search posts, browse tags, view profiles, and generate AI captions for images.
- Users can report posts, comments, and users, each once until staff review it. Administrators review reports, flag or delete content, and ban users.

### Messaging and Support

- Users message staff in real-time conversations with file attachments and voice messages.
- Conversations support voice and video calls with recordings, notes, and AI summaries.
- An AI support chatbot answers questions in text.
- Administrators handle conversations in a support inbox and resolve them when done. A closed conversation takes no new messages.

### Notifications

- Users receive in-app notifications with unread counts, and an email digest summarizes unread notifications.

### Administration

- The admin dashboard shows revenue from paid orders that were not refunded, order trends, order status distribution, and inventory.
- Administrators manage products, 3D models and print areas, variants, inventory, orders, and refunds.

## Out of Scope

- Third-party payment processing. Stripe was removed, and checkout completes through a local payment flow.
