using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using PrintlyServer.Data.Entities;
using PrintlyServer.Extensions;

namespace PrintlyServer.Data;

public class DatabaseContext(DbContextOptions<DatabaseContext> options) : IdentityDbContext<User>(options)
{
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Design> Designs => Set<Design>();
    public DbSet<Imprint> Imprints => Set<Imprint>();
    public DbSet<Asset> Assets => Set<Asset>();
    public DbSet<Broadcast> Broadcasts => Set<Broadcast>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<ChatbotMessage> ChatbotMessages => Set<ChatbotMessage>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ProductVariant> ProductVariants => Set<ProductVariant>();
    public DbSet<Inventory> Inventories => Set<Inventory>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<Post> Posts => Set<Post>();
    public DbSet<PostComment> PostComments => Set<PostComment>();
    public DbSet<PostReaction> PostReactions => Set<PostReaction>();
    public DbSet<PostBookmark> PostBookmarks => Set<PostBookmark>();
    public DbSet<Conversation> Conversations => Set<Conversation>();
    public DbSet<ConversationParticipant> ConversationParticipants => Set<ConversationParticipant>();
    public DbSet<ConversationMessage> ConversationMessages => Set<ConversationMessage>();
    public DbSet<Refund> Refunds => Set<Refund>();
    public DbSet<CallLog> CallLogs => Set<CallLog>();
    public DbSet<CallParticipant> CallParticipants => Set<CallParticipant>();
    public DbSet<UserFollower> UserFollowers => Set<UserFollower>();
    public DbSet<Report> Reports => Set<Report>();
    public DbSet<UserBlock> UserBlocks => Set<UserBlock>();
    public DbSet<PrintArea> PrintAreas => Set<PrintArea>();

    // New community feature DbSets
    public DbSet<Tag> Tags => Set<Tag>();
    public DbSet<PostTag> PostTags => Set<PostTag>();
    public DbSet<CommentReaction> CommentReactions => Set<CommentReaction>();
    public DbSet<PostShare> PostShares => Set<PostShare>();
    public DbSet<UserMute> UserMutes => Set<UserMute>();
    public DbSet<FollowRequest> FollowRequests => Set<FollowRequest>();
    public DbSet<PushToken> PushTokens => Set<PushToken>();
    public DbSet<NotificationPreference> NotificationPreferences => Set<NotificationPreference>();
    public DbSet<PostView> PostViews => Set<PostView>();

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        if (!optionsBuilder.IsConfigured)
            optionsBuilder.UseDatabase();
    }

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // Broadcast relationships
        builder
            .Entity<Broadcast>()
            .HasOne(b => b.Sender)
            .WithMany()
            .HasForeignKey(b => b.SenderId)
            .OnDelete(DeleteBehavior.Restrict);

        // Notification relationships
        builder
            .Entity<Notification>()
            .HasOne(n => n.User)
            .WithMany()
            .HasForeignKey(n => n.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder
            .Entity<Notification>()
            .HasOne(n => n.Conversation)
            .WithMany()
            .HasForeignKey(n => n.ConversationId)
            .OnDelete(DeleteBehavior.SetNull);

        // Index for faster queries
        builder
            .Entity<Notification>()
            .HasIndex(n => new
            {
                n.UserId,
                n.IsRead,
                n.IsDeleted,
            });

        builder.Entity<Notification>().HasIndex(n => n.CreatedAt);
        builder.Entity<Notification>().HasIndex(n => n.CreatedAt);

        builder
            .Entity<Product>()
            .HasMany(p => p.Variants)
            .WithOne(v => v.Product)
            .HasForeignKey(v => v.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        builder
            .Entity<Product>()
            .HasMany(p => p.PrintAreas)
            .WithOne(pa => pa.Product)
            .HasForeignKey(pa => pa.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<PrintArea>().HasIndex(pa => new { pa.ProductId, pa.AreaId }).IsUnique();

        builder
            .Entity<ProductVariant>()
            .HasOne(v => v.Inventory)
            .WithOne(i => i.Variant)
            .HasForeignKey<Inventory>(i => i.VariantId)
            .IsRequired()
            .OnDelete(DeleteBehavior.Cascade);

        // Unique constraint to prevent duplicate variants (same product, size, color)
        builder
            .Entity<ProductVariant>()
            .HasIndex(v => new
            {
                v.ProductId,
                v.Size,
                v.Color,
            })
            .IsUnique();

        // Index for querying active products
        builder.Entity<Product>().HasIndex(p => p.IsActive);

        // Order relationships
        builder
            .Entity<Order>()
            .HasOne(o => o.User)
            .WithMany()
            .HasForeignKey(o => o.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder
            .Entity<Order>()
            .HasMany(o => o.Items)
            .WithOne(i => i.Order)
            .HasForeignKey(i => i.OrderId)
            .OnDelete(DeleteBehavior.Cascade);

        // OrderItem relationships
        builder
            .Entity<OrderItem>()
            .HasOne(i => i.Variant)
            .WithMany()
            .HasForeignKey(i => i.VariantId)
            .OnDelete(DeleteBehavior.Restrict);

        // OrderItem -> Imprint relationship (nullable - only for customized products)
        builder
            .Entity<OrderItem>()
            .HasOne(i => i.Imprint)
            .WithMany()
            .HasForeignKey(i => i.ImprintId)
            .OnDelete(DeleteBehavior.SetNull);

        // Imprint -> Product relationship (optional association)
        builder
            .Entity<Imprint>()
            .HasOne(i => i.Product)
            .WithMany()
            .HasForeignKey(i => i.ProductId)
            .OnDelete(DeleteBehavior.SetNull);

        // Index for OrderItem imprint queries
        builder.Entity<OrderItem>().HasIndex(i => i.ImprintId);

        // Index for Imprint product queries
        builder.Entity<Imprint>().HasIndex(i => i.ProductId);

        // Index for querying orders by user and status
        builder.Entity<Order>().HasIndex(o => o.UserId);
        builder.Entity<Order>().HasIndex(o => o.Status);
        builder.Entity<Order>().HasIndex(o => o.CreatedAt);

        // Payment relationships (1:1 with Order)
        builder
            .Entity<Payment>()
            .HasOne(p => p.Order)
            .WithOne()
            .HasForeignKey<Payment>(p => p.OrderId)
            .OnDelete(DeleteBehavior.Restrict);

        // Unique constraints for Payment
        builder.Entity<Payment>().HasIndex(p => p.OrderId).IsUnique();
        builder.Entity<Payment>().HasIndex(p => p.Status);

        builder.Entity<Post>().HasOne(p => p.Author).WithMany().HasForeignKey(p => p.AuthorId).IsRequired();

        builder.Entity<Post>().HasOne(p => p.Photo).WithMany().HasForeignKey(p => p.PhotoId).IsRequired();

        builder
            .Entity<PostReaction>()
            .HasOne(pr => pr.Post)
            .WithMany(p => p.Reactions)
            .HasForeignKey(pr => pr.PostId)
            .OnDelete(DeleteBehavior.Cascade);

        builder
            .Entity<PostReaction>()
            .HasOne(pr => pr.User)
            .WithMany()
            .HasForeignKey(pr => pr.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<PostReaction>().HasIndex(pr => new { pr.PostId, pr.UserId }).IsUnique();

        // PostComment relationships
        builder
            .Entity<PostComment>()
            .HasOne(pc => pc.Post)
            .WithMany(p => p.Comments)
            .HasForeignKey(pc => pc.PostId)
            .OnDelete(DeleteBehavior.Cascade);

        builder
            .Entity<PostComment>()
            .HasOne(pc => pc.Author)
            .WithMany()
            .HasForeignKey(pc => pc.AuthorId)
            .OnDelete(DeleteBehavior.Restrict);

        builder
            .Entity<PostComment>()
            .HasOne(pc => pc.Parent)
            .WithMany(pc => pc.Replies)
            .HasForeignKey(pc => pc.ParentId)
            .OnDelete(DeleteBehavior.Restrict);

        // PostBookmark relationships
        builder
            .Entity<PostBookmark>()
            .HasOne(pb => pb.Post)
            .WithMany(p => p.Bookmarks)
            .HasForeignKey(pb => pb.PostId)
            .OnDelete(DeleteBehavior.Cascade);

        builder
            .Entity<PostBookmark>()
            .HasOne(pb => pb.User)
            .WithMany()
            .HasForeignKey(pb => pb.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<PostBookmark>().HasIndex(pb => new { pb.PostId, pb.UserId }).IsUnique();

        // Indexes for Post queries
        builder.Entity<Post>().HasIndex(p => p.AuthorId);
        builder.Entity<Post>().HasIndex(p => p.PostStatus);
        builder.Entity<Post>().HasIndex(p => p.Visibility);
        builder.Entity<Post>().HasIndex(p => p.CreatedAt);

        // Index for PostComment queries
        builder.Entity<PostComment>().HasIndex(pc => pc.PostId);
        builder.Entity<PostComment>().HasIndex(pc => pc.AuthorId);

        // Conversations
        builder
            .Entity<ConversationParticipant>()
            .HasOne(cp => cp.Conversation)
            .WithMany(c => c.Participants)
            .HasForeignKey(cp => cp.ConversationId)
            .OnDelete(DeleteBehavior.Cascade);

        builder
            .Entity<ConversationParticipant>()
            .HasOne(cp => cp.User)
            .WithMany()
            .HasForeignKey(cp => cp.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ConversationParticipant>().HasIndex(cp => new { cp.ConversationId, cp.UserId }).IsUnique();

        builder
            .Entity<ConversationMessage>()
            .HasOne(cm => cm.Conversation)
            .WithMany(c => c.Messages)
            .HasForeignKey(cm => cm.ConversationId)
            .OnDelete(DeleteBehavior.Cascade);

        builder
            .Entity<ConversationMessage>()
            .HasOne(cm => cm.Participant)
            .WithMany()
            .HasForeignKey(cm => cm.ParticipantId)
            .OnDelete(DeleteBehavior.Restrict);

        builder
            .Entity<ConversationMessage>()
            .HasOne(cm => cm.ReplyToMessage)
            .WithMany()
            .HasForeignKey(cm => cm.ReplyToMessageId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<ConversationMessage>().HasIndex(cm => cm.CreatedAt);

        // Refund relationships
        builder
            .Entity<Refund>()
            .HasOne(r => r.Payment)
            .WithMany()
            .HasForeignKey(r => r.PaymentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder
            .Entity<Refund>()
            .HasOne(r => r.Order)
            .WithMany()
            .HasForeignKey(r => r.OrderId)
            .OnDelete(DeleteBehavior.Restrict);

        builder
            .Entity<Refund>()
            .HasOne(r => r.RequestedByUser)
            .WithMany()
            .HasForeignKey(r => r.RequestedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder
            .Entity<Refund>()
            .HasOne(r => r.ProcessedByUser)
            .WithMany()
            .HasForeignKey(r => r.ProcessedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder
            .Entity<Refund>()
            .HasOne(r => r.Conversation)
            .WithMany()
            .HasForeignKey(r => r.ConversationId)
            .OnDelete(DeleteBehavior.SetNull);

        // Refund indexes
        builder.Entity<Refund>().HasIndex(r => r.PaymentId);
        builder.Entity<Refund>().HasIndex(r => r.OrderId);
        builder.Entity<Refund>().HasIndex(r => r.RequestedByUserId);
        builder.Entity<Refund>().HasIndex(r => r.Status);
        builder.Entity<Refund>().HasIndex(r => r.RequestedAt);

        // UserFollower relationships
        builder
            .Entity<UserFollower>()
            .HasOne(uf => uf.Follower)
            .WithMany(u => u.Following)
            .HasForeignKey(uf => uf.FollowerId)
            .OnDelete(DeleteBehavior.Cascade);

        builder
            .Entity<UserFollower>()
            .HasOne(uf => uf.Following)
            .WithMany(u => u.Followers)
            .HasForeignKey(uf => uf.FollowingId)
            .OnDelete(DeleteBehavior.Cascade);

        // Prevent duplicate follows
        builder.Entity<UserFollower>().HasIndex(uf => new { uf.FollowerId, uf.FollowingId }).IsUnique();

        // Indexes for queries
        builder.Entity<UserFollower>().HasIndex(uf => uf.FollowerId);
        builder.Entity<UserFollower>().HasIndex(uf => uf.FollowingId);

        // Report relationships
        builder
            .Entity<Report>()
            .HasOne(r => r.Reporter)
            .WithMany()
            .HasForeignKey(r => r.ReporterId)
            .OnDelete(DeleteBehavior.Restrict);

        builder
            .Entity<Report>()
            .HasOne(r => r.ReportedUser)
            .WithMany()
            .HasForeignKey(r => r.ReportedUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder
            .Entity<Report>()
            .HasOne(r => r.ReviewedBy)
            .WithMany()
            .HasForeignKey(r => r.ReviewedById)
            .OnDelete(DeleteBehavior.SetNull);

        builder
            .Entity<Report>()
            .HasOne(r => r.Post)
            .WithMany()
            .HasForeignKey(r => r.PostId)
            .OnDelete(DeleteBehavior.SetNull);

        builder
            .Entity<Report>()
            .HasOne(r => r.ReportedComment)
            .WithMany()
            .HasForeignKey(r => r.CommentId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<Report>().HasIndex(r => r.Status);
        builder.Entity<Report>().HasIndex(r => r.ReportType);
        builder.Entity<Report>().HasIndex(r => r.ReporterId);

        // Asset relationships
        builder
            .Entity<Asset>()
            .HasOne(a => a.User)
            .WithMany()
            .HasForeignKey(a => a.UserId)
            .OnDelete(DeleteBehavior.SetNull);

        // User avatar relationship (separate from Asset.User)
        builder
            .Entity<User>()
            .HasOne(u => u.Avatar)
            .WithMany()
            .HasForeignKey(u => u.AvatarId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<User>().HasIndex(u => u.AvatarId);

        // UserBlock relationships
        builder
            .Entity<UserBlock>()
            .HasOne(b => b.Blocker)
            .WithMany()
            .HasForeignKey(b => b.BlockerId)
            .OnDelete(DeleteBehavior.Cascade);

        builder
            .Entity<UserBlock>()
            .HasOne(b => b.Blocked)
            .WithMany()
            .HasForeignKey(b => b.BlockedId)
            .OnDelete(DeleteBehavior.Cascade);

        // Prevent duplicate blocks
        builder.Entity<UserBlock>().HasIndex(b => new { b.BlockerId, b.BlockedId }).IsUnique();
        builder.Entity<UserBlock>().HasIndex(b => b.BlockerId);
        builder.Entity<UserBlock>().HasIndex(b => b.BlockedId);

        // ============ New Community Feature Config ============

        // Tag - unique name
        builder.Entity<Tag>().HasIndex(t => t.Name).IsUnique();

        // PostTag - composite key join table
        builder.Entity<PostTag>().HasKey(pt => new { pt.PostId, pt.TagId });
        builder
            .Entity<PostTag>()
            .HasOne(pt => pt.Post)
            .WithMany(p => p.Tags)
            .HasForeignKey(pt => pt.PostId)
            .OnDelete(DeleteBehavior.Cascade);
        builder
            .Entity<PostTag>()
            .HasOne(pt => pt.Tag)
            .WithMany(t => t.PostTags)
            .HasForeignKey(pt => pt.TagId)
            .OnDelete(DeleteBehavior.Cascade);

        // CommentReaction relationships
        builder
            .Entity<CommentReaction>()
            .HasOne(cr => cr.Comment)
            .WithMany(c => c.CommentReactions)
            .HasForeignKey(cr => cr.CommentId)
            .OnDelete(DeleteBehavior.Cascade);
        builder
            .Entity<CommentReaction>()
            .HasOne(cr => cr.User)
            .WithMany()
            .HasForeignKey(cr => cr.UserId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<CommentReaction>().HasIndex(cr => new { cr.CommentId, cr.UserId }).IsUnique();

        // PostShare relationships
        builder
            .Entity<PostShare>()
            .HasOne(ps => ps.Post)
            .WithMany(p => p.Shares)
            .HasForeignKey(ps => ps.PostId)
            .OnDelete(DeleteBehavior.Cascade);
        builder
            .Entity<PostShare>()
            .HasOne(ps => ps.User)
            .WithMany()
            .HasForeignKey(ps => ps.UserId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<PostShare>().HasIndex(ps => ps.PostId);

        // UserMute relationships
        builder
            .Entity<UserMute>()
            .HasOne(um => um.Muter)
            .WithMany()
            .HasForeignKey(um => um.MuterId)
            .OnDelete(DeleteBehavior.Cascade);
        builder
            .Entity<UserMute>()
            .HasOne(um => um.Muted)
            .WithMany()
            .HasForeignKey(um => um.MutedId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<UserMute>().HasIndex(um => new { um.MuterId, um.MutedId }).IsUnique();
        builder.Entity<UserMute>().HasIndex(um => um.MuterId);

        // FollowRequest relationships
        builder
            .Entity<FollowRequest>()
            .HasOne(fr => fr.Requester)
            .WithMany()
            .HasForeignKey(fr => fr.RequesterId)
            .OnDelete(DeleteBehavior.Cascade);
        builder
            .Entity<FollowRequest>()
            .HasOne(fr => fr.Target)
            .WithMany()
            .HasForeignKey(fr => fr.TargetId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<FollowRequest>().HasIndex(fr => new { fr.RequesterId, fr.TargetId }).IsUnique();
        builder.Entity<FollowRequest>().HasIndex(fr => fr.TargetId);

        // PushToken relationships
        builder
            .Entity<PushToken>()
            .HasOne(pt => pt.User)
            .WithMany()
            .HasForeignKey(pt => pt.UserId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<PushToken>().HasIndex(pt => pt.Token).IsUnique();
        builder.Entity<PushToken>().HasIndex(pt => pt.UserId);

        // NotificationPreference relationships
        builder
            .Entity<NotificationPreference>()
            .HasOne(np => np.User)
            .WithMany()
            .HasForeignKey(np => np.UserId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<NotificationPreference>().HasIndex(np => new { np.UserId, np.Type }).IsUnique();

        // PostView relationships
        builder
            .Entity<PostView>()
            .HasOne(pv => pv.Post)
            .WithMany(p => p.Views)
            .HasForeignKey(pv => pv.PostId)
            .OnDelete(DeleteBehavior.Cascade);
        builder
            .Entity<PostView>()
            .HasOne(pv => pv.User)
            .WithMany()
            .HasForeignKey(pv => pv.UserId)
            .OnDelete(DeleteBehavior.SetNull);
        builder.Entity<PostView>().HasIndex(pv => pv.PostId);
        builder.Entity<PostView>().HasIndex(pv => new { pv.PostId, pv.UserId });
        builder.Entity<PostView>().HasIndex(pv => pv.CreatedAt);

        // Post pinned index
        builder.Entity<Post>().HasIndex(p => new { p.AuthorId, p.IsPinned });
    }

    public override int SaveChanges()
    {
        UpdateTimestamps();
        return base.SaveChanges();
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        UpdateTimestamps();
        return base.SaveChangesAsync(cancellationToken);
    }

    private void UpdateTimestamps()
    {
        var entities = ChangeTracker
            .Entries()
            .Where(x => x.Entity is BaseEntity && (x.State == EntityState.Added || x.State == EntityState.Modified));

        var now = DateTime.UtcNow;

        foreach (var entity in entities)
        {
            if (entity.State == EntityState.Added)
            {
                // Update creation timestamp only for new entities
                ((BaseEntity)entity.Entity).CreatedAt = now;
            }

            // Always update the modification timestamp
            ((BaseEntity)entity.Entity).UpdatedAt = now;
        }
    }
}
