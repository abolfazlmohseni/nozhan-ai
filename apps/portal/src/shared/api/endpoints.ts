/**
 * Complete map of verified endpoints implemented in `apps/api` (read-only audit).
 * Base URL automatically includes `/api/v1`.
 */
export const API = {
    health: "/health",
    auth: {
        me: "/auth/me",
        permissions: "/auth/permissions",
        sessions: "/auth/sessions",
        revokeSession: (id: string) => `/auth/sessions/${id}/revoke`,
        contextSwitch: "/auth/context/switch",
        logout: "/auth/logout",
        phoneChangeStatus: "/auth/phone-change/status",
        phoneChangeRequests: "/auth/phone-change/requests",
        phoneChangeChallenge: "/auth/phone-change/challenge",
        phoneChangeConfirm: "/auth/phone-change/confirm",
    },
    notifications: {
        vapidKey: "/notifications/push/vapid-public-key",
        subscribe: "/notifications/push/subscribe",
        unsubscribe: "/notifications/push/unsubscribe",
        mine: "/notifications/mine",
        read: (id: string) => `/notifications/${id}/read`,
        readAll: "/notifications/read-all",
        adminSend: "/admin/notifications/send",
    },
    public: {
        site: "/public/site",
        content: (key: string) => `/public/content/${key}`,
        pageSettings: (key: string) => `/public/pages/${key}/settings`,
        services: "/public/services",
        service: (slug: string) => `/public/services/${slug}`,
        serviceBuilder: (serviceId: string) => `/public/services/${serviceId}/builder`,
        estimateCustomPackage: (serviceId: string) =>
            `/public/services/${serviceId}/custom-package/estimate`,
        articleCategories: "/public/article-categories",
        articles: "/public/articles",
        media: (assetId: string) => `/public/media/${assetId}`,
        taxPreview: "/public/contracts/tax-preview",
        commentSettings: (targetType: string) =>
            `/public/comments/settings/${encodeURIComponent(targetType)}`,
        comments: (targetType: string, targetId: string) =>
            `/public/comments/${encodeURIComponent(targetType)}/${encodeURIComponent(targetId)}`,
        createComment: "/public/comments",
        reactComment: (commentId: string) => `/public/comments/${commentId}/react`,
        reportComment: (commentId: string) => `/public/comments/${commentId}/report`,
    },
    comments: {
        update: (commentId: string) => `/comments/${commentId}`,
        remove: (commentId: string) => `/comments/${commentId}`,
    },
    companies: {
        members: (cid: string) => `/companies/${cid}/members`,
        memberAccess: (cid: string) => `/companies/${cid}/members/access`,
        removeMember: (cid: string, uid: string) => `/companies/${cid}/members/${uid}`,
        revokeMemberRole: (cid: string, uid: string, rid: string) =>
            `/companies/${cid}/members/${uid}/roles/${rid}`,
        memberTicketDepts: (cid: string, uid: string) =>
            `/companies/${cid}/members/${uid}/ticket-departments`,
        roles: (cid: string) => `/companies/${cid}/roles`,
        role: (cid: string, rid: string) => `/companies/${cid}/roles/${rid}`,
        assignRole: (cid: string, rid: string) => `/companies/${cid}/roles/${rid}/assign`,
        billingProfile: (cid: string) => `/companies/${cid}/billing-profile`,
        projects: (cid: string) => `/companies/${cid}/projects`,
        sites: (cid: string) => `/companies/${cid}/sites`,
        assets: (cid: string) => `/companies/${cid}/assets`,
        invoices: (cid: string) => `/companies/${cid}/invoices`,
        wallet: (cid: string) => `/companies/${cid}/wallet`,
        walletPayments: (cid: string) => `/companies/${cid}/wallet/payments`,
        subscriptions: (cid: string) => `/companies/${cid}/subscriptions`,
        paymentMethods: (cid: string) => `/companies/${cid}/billing/payment-methods`,
        offlinePayments: (cid: string) => `/companies/${cid}/billing/offline-payments`,
        tickets: (cid: string) => `/companies/${cid}/tickets`,
        supportDepartments: (cid: string) => `/companies/${cid}/support/departments`,
    },
    projects: {
        members: (pid: string) => `/projects/${pid}/members`,
        memberAccess: (pid: string) => `/projects/${pid}/members/access`,
        removeMember: (pid: string, uid: string) => `/projects/${pid}/members/${uid}`,
        siteLinks: (pid: string) => `/projects/${pid}/site-links`,
        contracts: (pid: string) => `/projects/${pid}/contracts`,
        installments: (pid: string) => `/projects/${pid}/billing/installments`,
        budgetProposals: (pid: string) => `/projects/${pid}/budget-proposals`,
        approveBudgetProposal: (pid: string, proposalId: string) =>
            `/projects/${pid}/budget-proposals/${proposalId}/approve`,
        rejectBudgetProposal: (pid: string, proposalId: string) =>
            `/projects/${pid}/budget-proposals/${proposalId}/reject`,
        delivery: (pid: string) => `/projects/${pid}/delivery`,
        revisions: (pid: string) => `/projects/${pid}/revisions`,
        cancelRevision: (pid: string, rid: string) =>
            `/projects/${pid}/revisions/${rid}/cancel`,
        clientRequests: (pid: string) => `/projects/${pid}/client-requests`,
        respondClientRequest: (pid: string, crid: string) =>
            `/projects/${pid}/client-requests/${crid}/respond`,
        accept: (pid: string) => `/projects/${pid}/accept`,
        academyStatus: (pid: string) => `/projects/${pid}/academy/access-status`,
        academyTutorials: (pid: string) => `/projects/${pid}/academy/tutorials`,
        tutorialProgress: (pid: string, tid: string) =>
            `/projects/${pid}/academy/tutorials/${tid}/progress`,
        tutorialVideo: (pid: string, tid: string) =>
            `/projects/${pid}/academy/tutorials/${tid}/video`,
        clientTasks: (pid: string) => `/projects/${pid}/client-tasks`,
        approveClientTask: (pid: string, tid: string) =>
            `/projects/${pid}/client-tasks/${tid}/approve`,
        reviseClientTask: (pid: string, tid: string) =>
            `/projects/${pid}/client-tasks/${tid}/request-revision`,
        formsApplicable: (pid: string) => `/projects/${pid}/forms/applicable`,
        formsSubmissions: (pid: string) => `/projects/${pid}/forms/submissions`,
        formDraft: (pid: string, fid: string) => `/projects/${pid}/forms/${fid}/draft`,
        formsSubmit: (pid: string) => `/projects/${pid}/forms/submit`,
        supportQuota: (pid: string) => `/projects/${pid}/support/quota`,
        supportRecharge: (pid: string) => `/projects/${pid}/support/recharge`,
    },
    contracts: {
        create: "/contracts",
        detail: (id: string) => `/contracts/${id}`,
        parameters: (id: string) => `/contracts/${id}/parameters`,
        pdf: (id: string) => `/contracts/${id}/pdf`,
        sign: (id: string) => `/contracts/${id}/sign`,
        signChallenge: (id: string) => `/contracts/${id}/sign/challenge`,
        signConfirm: (id: string) => `/contracts/${id}/sign/confirm`,
        requestPayment: (id: string, milestoneCode: string) =>
            `/contracts/${id}/payments/${encodeURIComponent(milestoneCode)}/request`,
    },
    invoices: {
        detail: (id: string) => `/invoices/${id}`,
        pdf: (id: string) => `/invoices/${id}/pdf`,
    },
    customPackages: {
        create: "/custom-packages",
        mine: "/custom-packages/mine",
        detail: (id: string) => `/custom-packages/${id}`,
    },
    storage: {
        uploadLimits: "/storage/assets/upload-limits",
        upload: "/storage/assets/upload",
        download: (assetId: string) => `/storage/assets/${assetId}/download`,
    },
    support: {
        departments: "/support/departments",
        ticket: (id: string) => `/tickets/${id}`,
        ticketMessages: (id: string) => `/tickets/${id}/messages`,
        ticketClose: (id: string) => `/tickets/${id}/close`,
    },
    staff: {
        myTasks: "/staff/tasks/mine",
        startTask: (tid: string) => `/staff/tasks/${tid}/start`,
        submitTask: (tid: string) => `/staff/tasks/${tid}/submit`,
        companyWorkspace: (cid: string) => `/staff/companies/${cid}/workspace`,
        projectWorkspace: (pid: string) => `/staff/projects/${pid}/workspace`,
    },
    admin: {
        jobsStatus: "/admin/jobs/status",
        jobRun: (key: string) => `/admin/jobs/${encodeURIComponent(key)}/run`,
        companies: "/admin/companies",
        companyKyc: (cid: string) => `/admin/companies/${cid}/billing-profile/kyc`,
        companyStaff: (cid: string) => `/admin/companies/${cid}/staff`,
        removeCompanyStaff: (cid: string, sid: string) =>
            `/admin/companies/${cid}/staff/${sid}`,
        projectStaff: (pid: string) => `/admin/projects/${pid}/staff`,
        projectTasks: (pid: string) => `/admin/projects/${pid}/tasks`,
        reviewTask: (tid: string) => `/admin/tasks/${tid}/review`,
        staff: "/admin/staff",
        staffMember: (sid: string) => `/admin/staff/${sid}`,
        staffAccess: (uid: string) => `/admin/access/staff/${uid}`,
        roles: "/admin/roles",
        role: (rid: string) => `/admin/roles/${rid}`,
        assignRole: (rid: string) => `/admin/roles/${rid}/assign`,
        unassignRole: (rid: string, sid: string) =>
            `/admin/roles/${rid}/assign/${sid}`,
        services: "/admin/services",
        service: (id: string) => `/admin/services/${id}`,
        serviceCategories: (sid: string) => `/admin/services/${sid}/categories`,
        serviceCategory: (sid: string, cid: string) =>
            `/admin/services/${sid}/categories/${cid}`,
        serviceCapabilities: (sid: string) => `/admin/services/${sid}/capabilities`,
        serviceCapability: (sid: string, cid: string) =>
            `/admin/services/${sid}/capabilities/${cid}`,
        servicePlans: (sid: string) => `/admin/services/${sid}/plans`,
        servicePlan: (sid: string, pid: string) =>
            `/admin/services/${sid}/plans/${pid}`,
        customPackages: "/admin/custom-packages",
        configureCustomPackage: (id: string) =>
            `/admin/custom-packages/${id}/configure`,
        finalizeCustomPackage: (id: string) =>
            `/admin/custom-packages/${id}/finalize`,
        contracts: "/admin/contracts",
        contract: (id: string) => `/admin/contracts/${id}`,
        terminateContract: (id: string) => `/admin/contracts/${id}/terminate`,
        contractSettings: "/admin/contracts/settings",
        contractSettingsByType: (type: "INDIVIDUAL" | "ORGANIZATION") =>
            `/admin/contracts/settings/${type}`,
        contractParameters: "/admin/contracts/parameters",
        contractParameter: (id: string) => `/admin/contracts/parameters/${id}`,
        contractLocales: "/admin/contracts/locales",
        contractLocale: (locale: string) => `/admin/contracts/locales/${locale}`,
        planTemplates: (planId: string) =>
            `/admin/contracts/plans/${planId}/templates`,
        planTemplate: (planId: string, vid: string) =>
            `/admin/contracts/plans/${planId}/templates/${vid}`,
        publishPlanTemplate: (planId: string, vid: string) =>
            `/admin/contracts/plans/${planId}/templates/${vid}/publish`,
        planMilestones: (planId: string) =>
            `/admin/billing/plans/${planId}/milestones`,
        gateways: "/admin/billing/gateways",
        invoices: "/admin/billing/invoices",
        issueInvoice: (id: string) => `/admin/billing/invoices/${id}/issue`,
        recordInvoicePayment: (id: string) =>
            `/admin/billing/invoices/${id}/record-payment`,
        voidInvoice: (id: string) => `/admin/billing/invoices/${id}/void`,
        refundInvoice: (id: string) => `/admin/billing/invoices/${id}/refunds`,
        walletTopup: (cid: string) =>
            `/admin/billing/companies/${cid}/wallet/topups`,
        projectExpenses: (pid: string) => `/admin/billing/projects/${pid}/expenses`,
        projectProfitability: (pid: string) =>
            `/admin/billing/projects/${pid}/profitability`,
        subscriptions: "/admin/billing/subscriptions",
        renewSubscription: (id: string) =>
            `/admin/billing/subscriptions/${id}/renew`,
        suspendSubscription: (id: string) =>
            `/admin/billing/subscriptions/${id}/suspend`,
        unsuspendSubscription: (id: string) =>
            `/admin/billing/subscriptions/${id}/unsuspend`,
        paymentMethods: "/admin/billing/payment-methods",
        paymentMethod: (id: string) => `/admin/billing/payment-methods/${id}`,
        offlinePayments: "/admin/billing/offline-payments",
        reviewOfflinePayment: (id: string) =>
            `/admin/billing/offline-payments/${id}/review`,
        deliverySettings: "/admin/delivery/settings",
        startDelivery: (pid: string) => `/admin/projects/${pid}/delivery/start`,
        staffSchedule: (pid: string) =>
            `/admin/projects/${pid}/delivery/staff-schedule`,
        submitDeliveryReview: (pid: string) =>
            `/admin/projects/${pid}/delivery/submit-for-review`,
        revisionAllowance: (pid: string) =>
            `/admin/projects/${pid}/revisions/allowance`,
        projectClientRequests: (pid: string) =>
            `/admin/projects/${pid}/client-requests`,
        resolveClientRequest: (pid: string, crid: string) =>
            `/admin/projects/${pid}/client-requests/${crid}/resolve`,
        cancelClientRequest: (pid: string, crid: string) =>
            `/admin/projects/${pid}/client-requests/${crid}/cancel`,
        remindClientRequest: (pid: string, crid: string) =>
            `/admin/projects/${pid}/client-requests/${crid}/remind`,
        revisions: "/admin/project-revisions",
        quoteRevision: (id: string) => `/admin/project-revisions/${id}/quote`,
        startRevision: (id: string) => `/admin/project-revisions/${id}/start`,
        deliverRevision: (id: string) => `/admin/project-revisions/${id}/deliver`,
        rejectRevision: (id: string) => `/admin/project-revisions/${id}/reject`,
        supportDepartments: "/admin/support/departments",
        supportDepartment: (id: string) => `/admin/support/departments/${id}`,
        creditRecharge: (id: string) => `/admin/support/recharges/${id}/credit`,
        tickets: "/admin/tickets",
        ticket: (id: string) => `/admin/tickets/${id}`,
        claimTicket: (id: string) => `/admin/tickets/${id}/claim`,
        transferTicket: (id: string) => `/admin/tickets/${id}/transfer`,
        ticketMessages: (id: string) => `/admin/tickets/${id}/messages`,
        quoteRequests: "/admin/quote-requests",
        quoteRequest: (id: string) => `/admin/quote-requests/${id}`,
        quoteStatus: (id: string) => `/admin/quote-requests/${id}/status`,
        publicContent: "/admin/public-content",
        publicContentKey: (key: string) => `/admin/public-content/${key}`,
        pageSettings: "/admin/page-settings",
        pageSettingKey: (key: string) => `/admin/page-settings/${key}`,
        articleCategories: "/admin/article-categories",
        articles: "/admin/articles",
        article: (id: string) => `/admin/articles/${id}`,
        publishArticle: (id: string) => `/admin/articles/${id}/publish`,
        forms: "/admin/forms",
        form: (id: string) => `/admin/forms/${id}`,
        publishForm: (id: string) => `/admin/forms/${id}/publish`,
        formSubmissions: "/admin/form-submissions",
        reviewFormSubmission: (id: string) => `/admin/form-submissions/${id}/review`,
        smsSenders: "/admin/sms/senders",
        smsSendersSync: "/admin/sms/senders/sync",
        smsPatterns: "/admin/sms/patterns",
        smsPatternsSync: "/admin/sms/patterns/sync",
        smsEventRegistry: "/admin/sms/events/registry",
        smsEventBindings: "/admin/sms/events/bindings",
        smsLogs: "/admin/sms/logs",
        storageBackends: "/admin/storage/backends",
        storageBackend: (id: string) => `/admin/storage/backends/${id}`,
        testStorageBackend: (id: string) => `/admin/storage/backends/${id}/test`,
        storageRoutingRules: "/admin/storage/routing-rules",
        storageRoutingRule: (cat: string) => `/admin/storage/routing-rules/${cat}`,
        storageAssets: "/admin/storage/assets",
        storageUpload: "/admin/storage/assets/upload",
        syncStorageAsset: (id: string) => `/admin/storage/assets/${id}/sync`,
        deleteStorageAsset: (id: string) => `/admin/storage/assets/${id}`,
        academyCapabilities: "/admin/academy/capabilities",
        academyCapability: (id: string) => `/admin/academy/capabilities/${id}`,
        academyPlanCaps: (pid: string) => `/admin/academy/plans/${pid}/capabilities`,
        academyProjectCaps: (pid: string) =>
            `/admin/academy/projects/${pid}/capabilities`,
        academySyncProjectCaps: (pid: string) =>
            `/admin/academy/projects/${pid}/capabilities/sync-plan`,
        academyTutorials: "/admin/academy/tutorials",
        academyTutorial: (id: string) => `/admin/academy/tutorials/${id}`,
        academyMissingVideos: "/admin/academy/missing-videos",
        auditLogs: "/admin/audit/logs",
        auditStats: "/admin/audit/stats",
        auditRetention: "/admin/audit/retention-policy",
        auditArchives: "/admin/audit/archives",
        auditArchiveDownload: (id: string) =>
            `/admin/audit/archives/${id}/download`,
        auditArchivePrune: "/admin/audit/maintenance/archive-and-prune",
        phoneChangeRequests: "/admin/audit/phone-change-requests",
        reviewPhoneChange: (id: string) =>
            `/admin/audit/phone-change-requests/${id}/review`,
        projectBudgetProposals: (pid: string) =>
            `/admin/projects/${pid}/budget-proposals`,
        markBudgetProposalPaid: (proposalId: string) =>
            `/admin/budget-proposals/${proposalId}/mark-paid`,
        completeBudgetProposal: (proposalId: string) =>
            `/admin/budget-proposals/${proposalId}/complete`,
        commentsSettings: "/admin/comments/settings",
        commentSettingsByScope: (scopeKey: string) =>
            `/admin/comments/settings/${encodeURIComponent(scopeKey)}`,
        commentsStats: "/admin/comments/stats",
        comments: "/admin/comments",
        bulkModerateComments: "/admin/comments/bulk-moderate",
        moderateComment: (commentId: string) =>
            `/admin/comments/${commentId}/moderate`,
        replyComment: (commentId: string) => `/admin/comments/${commentId}/reply`,
        pinComment: (commentId: string) => `/admin/comments/${commentId}/pin`,
        deleteComment: (commentId: string) => `/admin/comments/${commentId}`,
    },
} as const;
