
import { Router } from "express";
import { registerMerchantApplication } from "../controllers/merchant-application.controller.js";
import {
    approveMerchantApplication,
    getMerchantApplication,
    listMerchantApplications,
    rejectMerchantApplication
} from "../controllers/merchant-application-admin.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";
import { requirePermission } from "../middleware/permission.middleware.js";

const router = Router();

/**
 * @swagger
 * /api/merchant-applications:
 *   post:
 *     summary: Submit merchant registration application
 *     description: Public endpoint for merchants to submit a signup application. The account remains inactive until admin approval.
 *     tags:
 *       - Merchant Applications
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - businessName
 *               - businessType
 *               - businessCategory
 *               - averageShipmentsPerDay
 *               - shippingCoverage
 *               - paymentMethod
 *               - contactPerson
 *               - email
 *               - phone
 *               - businessAddress
 *               - businessCity
 *               - returnAddress
 *               - returnCity
 *               - returnArea
 *               - returnContactPerson
 *               - returnContactNumber
 *               - password
 *             properties:
 *               businessName:
 *                 type: string
 *               businessType:
 *                 type: string
 *               businessCategory:
 *                 type: string
 *               website:
 *                 type: string
 *               socialMediaLink:
 *                 type: string
 *               registrationNumber:
 *                 type: string
 *               businessDescription:
 *                 type: string
 *               averageShipmentsPerDay:
 *                 type: string
 *               averageShipmentsPerMonth:
 *                 type: string
 *               currentCourierPartner:
 *                 type: string
 *               shippingCoverage:
 *                 type: string
 *               shippingCities:
 *                 type: array
 *                 items:
 *                   type: string
 *               pickupRequired:
 *                 type: boolean
 *               pickupAddress:
 *                 type: string
 *               paymentMethod:
 *                 type: string
 *               expectedCodVolume:
 *                 type: string
 *               contactPerson:
 *                 type: string
 *               email:
 *                 type: string
 *               phone:
 *                 type: string
 *               alternatePhone:
 *                 type: string
 *               businessAddress:
 *                 type: string
 *               businessCity:
 *                 type: string
 *               returnAddress:
 *                 type: string
 *               returnCity:
 *                 type: string
 *               returnArea:
 *                 type: string
 *               returnContactPerson:
 *                 type: string
 *               returnContactNumber:
 *                 type: string
 *               password:
 *                 type: string
 *                 format: password
 *     responses:
 *       201:
 *         description: Merchant application submitted successfully
 *       400:
 *         description: Invalid or missing required fields
 *       409:
 *         description: An account with this email already exists
 *       500:
 *         description: Internal server error
 */

/**
 * @swagger
 * /api/merchant-applications:
 *   get:
 *     summary: List merchant applications
 *     tags: [Merchant Applications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *       - in: query
 *         name: pageSize
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, approved, rejected, all]
 *     responses:
 *       200:
 *         description: Applications and pagination metadata
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Permission denied
 * /api/merchant-applications/{id}:
 *   get:
 *     summary: Get merchant application details
 *     tags: [Merchant Applications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Application details
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Permission denied
 *       404:
 *         description: Application not found
 * /api/merchant-applications/{id}/approve:
 *   patch:
 *     summary: Approve a pending merchant application
 *     tags: [Merchant Applications]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Application approved and merchant account activated
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Permission denied
 *       409:
 *         description: Application already reviewed
 * /api/merchant-applications/{id}/reject:
 *   patch:
 *     summary: Reject a pending merchant application
 *     tags: [Merchant Applications]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Application rejected and merchant account kept inactive
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Permission denied
 *       409:
 *         description: Application already reviewed
 */

// Public merchant signup application
router.post("/", registerMerchantApplication);

router.get(
    "/",
    authenticateToken,
    requirePermission("view_merchant_applications"),
    listMerchantApplications
);
router.get(
    "/:id",
    authenticateToken,
    requirePermission("view_merchant_applications"),
    getMerchantApplication
);
router.patch(
    "/:id/approve",
    authenticateToken,
    requirePermission("approve_merchant_applications"),
    approveMerchantApplication
);
router.patch(
    "/:id/reject",
    authenticateToken,
    requirePermission("reject_merchant_applications"),
    rejectMerchantApplication
);

export default router;
