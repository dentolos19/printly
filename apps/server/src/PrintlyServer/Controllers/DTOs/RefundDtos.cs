using System.ComponentModel.DataAnnotations;
using PrintlyServer.Data.Entities;

namespace PrintlyServer.Controllers.Dtos;

// Refund DTOs

public enum RefundStatusDto
{
    Requested = 0,
    UnderReview = 1,
    Approved = 2,
    Rejected = 3,
    Processing = 4,
    Completed = 5,
    Failed = 6,
}

public enum RefundReasonDto
{
    // Pre-shipping reasons (available for Paid, Processing)
    ChangedMind = 0,
    OrderedByMistake = 1,
    FoundBetterPrice = 2,
    TooLongToProcess = 3,

    // Post-shipping reasons (available for Shipped, Delivered)
    DamagedInShipping = 4,
    WrongItemReceived = 5,
    ItemNotAsDescribed = 6,
    DefectiveProduct = 7,
    WrongSize = 8,
    QualityNotAsExpected = 9,
    NeverReceived = 10,

    // Always available
    Other = 11,
}

// Request DTOs
public record CreateRefundRequest(
    Guid OrderId,
    decimal RequestedAmount,
    [EnumDataType(typeof(RefundReasonDto))] RefundReasonDto Reason,
    [StringLength(1000)] string? CustomerNotes
);

public record ApproveRefundRequest(decimal? ApprovedAmount, [StringLength(1000)] string? AdminNotes);

public record RejectRefundRequest([StringLength(1000)] string? AdminNotes);

// Response DTOs
public record RefundResponse(
    Guid Id,
    Guid PaymentId,
    Guid OrderId,
    string RequestedByUserId,
    string RequestedByUserName,
    string? ProcessedByUserId,
    string? ProcessedByUserName,
    decimal RequestedAmount,
    decimal? ApprovedAmount,
    RefundReasonDto Reason,
    string? CustomerNotes,
    string? AdminNotes,
    RefundStatusDto Status,
    DateTime RequestedAt,
    DateTime? ProcessedAt,
    Guid? ConversationId,
    DateTime CreatedAt,
    DateTime UpdatedAt
);

public record RefundSummaryResponse(
    Guid Id,
    Guid OrderId,
    decimal RequestedAmount,
    decimal? ApprovedAmount,
    RefundReasonDto Reason,
    RefundStatusDto Status,
    DateTime RequestedAt,
    DateTime? ProcessedAt
);

public record RefundWithOrderResponse(
    Guid Id,
    Guid PaymentId,
    Guid OrderId,
    string RequestedByUserId,
    string RequestedByUserName,
    string? ProcessedByUserId,
    string? ProcessedByUserName,
    decimal RequestedAmount,
    decimal? ApprovedAmount,
    RefundReasonDto Reason,
    string? CustomerNotes,
    string? AdminNotes,
    RefundStatusDto Status,
    DateTime RequestedAt,
    DateTime? ProcessedAt,
    Guid? ConversationId,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    // Order info
    decimal OrderTotalAmount,
    OrderStatus OrderStatus,
    int OrderItemCount
);
