import type { Request, Response } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import pool from "../config/database.js";

type ApplicationStatus = "pending" | "approved" | "rejected";

interface MerchantApplicationRow extends RowDataPacket {
    id: number;
    businessName: string;
    businessType: string;
    businessCategory: string;
    website: string | null;
    socialMediaLink: string | null;
    registrationNumber: string | null;
    businessDescription: string | null;
    averageShipmentsPerDay: string;
    averageShipmentsPerMonth: string | null;
    currentCourierPartner: string | null;
    shippingCoverage: string;
    shippingCities: string | null;
    pickupRequired: number;
    pickupAddress: string | null;
    paymentMethod: string;
    expectedCodVolume: string | null;
    contactPerson: string;
    email: string;
    phone: string;
    alternatePhone: string | null;
    businessAddress: string;
    businessCity: string;
    returnAddress: string;
    returnCity: string;
    returnArea: string;
    returnContactPerson: string;
    returnContactNumber: string;
    status: ApplicationStatus;
    rejectionReason: string | null;
    submittedAt: Date;
    reviewedAt: Date | null;
}

interface PendingApplicationRow extends RowDataPacket {
    application_id: number;
    user_id: number | null;
    status: ApplicationStatus;
    business_name: string;
    contact_person: string;
    email: string;
    phone: string;
    business_address: string;
    business_city: string;
    pickup_required: number;
    pickup_address: string | null;
}

interface UserActiveRow extends RowDataPacket {
    user_id: number;
}

const applicationFields = `
    ma.application_id AS id,
    ma.business_name AS businessName,
    ma.business_type AS businessType,
    ma.business_category AS businessCategory,
    ma.website AS website,
    ma.social_media_link AS socialMediaLink,
    ma.registration_number AS registrationNumber,
    ma.business_description AS businessDescription,
    ma.average_shipments_per_day AS averageShipmentsPerDay,
    ma.average_shipments_per_month AS averageShipmentsPerMonth,
    ma.current_courier_partner AS currentCourierPartner,
    ma.shipping_coverage AS shippingCoverage,
    ma.shipping_cities AS shippingCities,
    ma.pickup_required AS pickupRequired,
    ma.pickup_address AS pickupAddress,
    ma.payment_method AS paymentMethod,
    ma.expected_cod_volume AS expectedCodVolume,
    ma.contact_person AS contactPerson,
    ma.email AS email,
    ma.phone AS phone,
    ma.alternate_phone AS alternatePhone,
    ma.business_address AS businessAddress,
    ma.business_city AS businessCity,
    ma.return_address AS returnAddress,
    ma.return_city AS returnCity,
    ma.return_area AS returnArea,
    ma.return_contact_person AS returnContactPerson,
    ma.return_contact_number AS returnContactNumber,
    ma.status AS status,
    ma.rejection_reason AS rejectionReason,
    ma.created_at AS submittedAt,
    ma.reviewed_at AS reviewedAt
`;

const validStatuses: ApplicationStatus[] = [
    "pending",
    "approved",
    "rejected"
];

const parsePositiveInteger = (
    value: unknown,
    fallback: number
): number | null => {
    if (value === undefined) {
        return fallback;
    }

    if (typeof value !== "string" || !/^\d+$/.test(value)) {
        return null;
    }

    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
};

const getApplicationId = (value: unknown): number | null => {
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
        return null;
    }

    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
};

export const listMerchantApplications = async (
    req: Request,
    res: Response
): Promise<void> => {
    const page = parsePositiveInteger(req.query.page, 1);
    const pageSize = parsePositiveInteger(req.query.pageSize, 10);
    const status = req.query.status ?? "pending";
    const search = req.query.search ?? "";

    if (
        page === null ||
        pageSize === null ||
        pageSize > 100 ||
        typeof status !== "string" ||
        (status !== "all" && !validStatuses.includes(status as ApplicationStatus)) ||
        typeof search !== "string" ||
        search.length > 100
    ) {
        res.status(400).json({ message: "Invalid application filters." });
        return;
    }

    const offset = (page - 1) * pageSize;
    if (!Number.isSafeInteger(offset)) {
        res.status(400).json({ message: "Invalid page number." });
        return;
    }

    const conditions: string[] = [];
    const parameters: Array<string | number> = [];

    if (status !== "all") {
        conditions.push("ma.status = ?");
        parameters.push(status);
    }

    if (search.trim()) {
        const searchTerm = `%${search.trim()}%`;
        conditions.push(`(
            ma.business_name LIKE ? OR
            ma.contact_person LIKE ? OR
            ma.email LIKE ? OR
            ma.phone LIKE ? OR
            ma.business_city LIKE ?
        )`);
        parameters.push(
            searchTerm,
            searchTerm,
            searchTerm,
            searchTerm,
            searchTerm
        );
    }

    const whereClause = conditions.length
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

    try {
        const [applications] = await pool.execute<MerchantApplicationRow[]>(
            `SELECT ${applicationFields}
             FROM merchant_applications ma
             ${whereClause}
             ORDER BY ma.created_at DESC, ma.application_id DESC
             LIMIT ? OFFSET ?`,
            [...parameters, pageSize, offset]
        );

        const [countRows] = await pool.execute<
            Array<RowDataPacket & { total: number }>
        >(
            `SELECT COUNT(*) AS total
             FROM merchant_applications ma
             ${whereClause}`,
            parameters
        );

        const [pendingRows] = await pool.execute<
            Array<RowDataPacket & { total: number }>
        >(
            "SELECT COUNT(*) AS total FROM merchant_applications WHERE status = 'pending'"
        );

        res.status(200).json({
            applications,
            total: countRows[0]?.total ?? 0,
            pendingCount: pendingRows[0]?.total ?? 0,
            page,
            pageSize
        });
    } catch (error) {
        console.error("List merchant applications error:", error);
        res.status(500).json({
            message: "Failed to fetch merchant applications."
        });
    }
};

export const getMerchantApplication = async (
    req: Request,
    res: Response
): Promise<void> => {
    const applicationId = getApplicationId(req.params.id);
    if (applicationId === null) {
        res.status(400).json({ message: "Invalid application ID." });
        return;
    }

    try {
        const [rows] = await pool.execute<MerchantApplicationRow[]>(
            `SELECT ${applicationFields}
             FROM merchant_applications ma
             WHERE ma.application_id = ?`,
            [applicationId]
        );

        if (!rows[0]) {
            res.status(404).json({ message: "Merchant application not found." });
            return;
        }

        res.status(200).json({ application: rows[0] });
    } catch (error) {
        console.error("Get merchant application error:", error);
        res.status(500).json({
            message: "Failed to fetch merchant application."
        });
    }
};

const reviewApplication = async (
    req: Request,
    res: Response,
    decision: "approve" | "reject"
): Promise<void> => {
    const applicationId = getApplicationId(req.params.id);
    const reviewerId = req.user?.userId;
    if (applicationId === null) {
        res.status(400).json({ message: "Invalid application ID." });
        return;
    }
    if (!reviewerId) {
        res.status(401).json({ message: "Authentication required." });
        return;
    }

    let connection: Awaited<ReturnType<typeof pool.getConnection>> | undefined;
    let transactionStarted = false;

    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        const [applications] = await connection.execute<PendingApplicationRow[]>(
            `SELECT application_id, user_id, status, business_name,
                    contact_person, email, phone, business_address,
                    business_city, pickup_required, pickup_address
             FROM merchant_applications
             WHERE application_id = ?
             FOR UPDATE`,
            [applicationId]
        );
        const application = applications[0];

        if (!application) {
            await connection.rollback();
            transactionStarted = false;
            res.status(404).json({ message: "Merchant application not found." });
            return;
        }

        if (application.status !== "pending") {
            await connection.rollback();
            transactionStarted = false;
            res.status(409).json({
                message: `This application has already been ${application.status}.`
            });
            return;
        }

        if (!application.user_id) {
            throw new Error("Merchant application has no associated user.");
        }

        const [users] = await connection.execute<UserActiveRow[]>(
            "SELECT user_id FROM users WHERE user_id = ? FOR UPDATE",
            [application.user_id]
        );
        if (!users[0]) {
            throw new Error("Merchant application user was not found.");
        }

        if (decision === "approve") {
            await connection.execute<ResultSetHeader>(
                `INSERT INTO merchants
                    (user_id, business_name, contact_person, email, phone,
                     pickup_address, city, is_active)
                 VALUES (?, ?, ?, ?, ?, ?, ?, TRUE)`,
                [
                    application.user_id,
                    application.business_name,
                    application.contact_person,
                    application.email,
                    application.phone,
                    application.pickup_required && application.pickup_address
                        ? application.pickup_address
                        : application.business_address,
                    application.business_city
                ]
            );

            await connection.execute<ResultSetHeader>(
                "UPDATE users SET is_active = TRUE WHERE user_id = ?",
                [application.user_id]
            );
        } else {
            await connection.execute<ResultSetHeader>(
                "UPDATE users SET is_active = FALSE WHERE user_id = ?",
                [application.user_id]
            );
        }

        const [result] = await connection.execute<ResultSetHeader>(
            `UPDATE merchant_applications
             SET status = ?, reviewed_by = ?, reviewed_at = NOW()
             WHERE application_id = ? AND status = 'pending'`,
            [decision === "approve" ? "approved" : "rejected", reviewerId, applicationId]
        );
        if (result.affectedRows !== 1) {
            await connection.rollback();
            transactionStarted = false;
            res.status(409).json({
                message: "This application has already been reviewed."
            });
            return;
        }

        await connection.commit();
        transactionStarted = false;
        res.status(200).json({
            message: `Merchant application ${decision === "approve" ? "approved" : "rejected"} successfully.`,
            status: decision === "approve" ? "approved" : "rejected"
        });
    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "ER_DUP_ENTRY"
        ) {
            res.status(409).json({
                message: "A merchant record already exists for this application."
            });
            return;
        }

        console.error(`Merchant application ${decision} error:`, error);
        res.status(500).json({
            message: `Could not ${decision} merchant application.`
        });
    } finally {
        connection?.release();
    }
};

export const approveMerchantApplication = (
    req: Request,
    res: Response
): Promise<void> => reviewApplication(req, res, "approve");

export const rejectMerchantApplication = (
    req: Request,
    res: Response
): Promise<void> => reviewApplication(req, res, "reject");
