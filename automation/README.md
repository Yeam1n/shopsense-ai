# n8n Support Handoff Setup

1. Open your local n8n instance.
2. Import `shopsense-support-handoff.json`.
3. Open the **Email Shop Owner** node and select/create your SMTP credentials. Set a sender address if your n8n instance uses `SHOPSENSE_FROM_EMAIL`.
4. Activate the workflow.
5. Copy the production webhook URL and put it in `apps/api/.env` as `N8N_SUPPORT_WEBHOOK`.
6. Restart the Node API.

When the ShopSense AI assistant cannot verify an answer from the selected shop's shipping/return policy, the API stores a `support_handoffs` record and posts the conversation ID, shop, customer message, shop email and reason to n8n. If the shop has an email address, n8n sends a notification to the shop owner. The owner then opens **Seller Studio → Support** to read the full conversation and reply. If the handoff is platform-level or the shop has no email, the webhook still acknowledges the event and the admin can review it in **Admin → Support**.

The database record and seller/admin inbox remain the source of truth even if n8n or email is offline. No SMTP credentials are stored in the project ZIP.
