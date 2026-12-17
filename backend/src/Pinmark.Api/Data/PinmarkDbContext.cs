using Microsoft.EntityFrameworkCore;
using Pinmark.Api.Domain;

namespace Pinmark.Api.Data;

public sealed class PinmarkDbContext(DbContextOptions<PinmarkDbContext> options) : DbContext(options)
{
    public DbSet<Asset> Assets => Set<Asset>();

    public DbSet<Annotation> Annotations => Set<Annotation>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // Enums are stored by name so the data stays readable and reordering members is safe.
        configurationBuilder.Properties<Severity>().HaveConversion<string>().HaveMaxLength(16);
        configurationBuilder.Properties<AnnotationStatus>().HaveConversion<string>().HaveMaxLength(16);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Asset>(asset =>
        {
            asset.Property(a => a.Id).HasMaxLength(64);
            asset.Property(a => a.Name).HasMaxLength(120);
            asset.Property(a => a.Description).HasMaxLength(500);
            asset.Property(a => a.ModelUrl).HasMaxLength(500);
            asset.HasData(SampleData.Assets);
        });

        modelBuilder.Entity<Annotation>(annotation =>
        {
            annotation.Property(a => a.AssetId).HasMaxLength(64);
            annotation.Property(a => a.Title).HasMaxLength(Annotation.TitleMaxLength);
            annotation.Property(a => a.Body).HasMaxLength(Annotation.BodyMaxLength);
            annotation.Property(a => a.PartName).HasMaxLength(Annotation.PartNameMaxLength);
            annotation.ComplexProperty(a => a.Position);
            annotation.ComplexProperty(a => a.Normal);
            annotation.Property(a => a.Version).IsRowVersion();
            annotation.HasOne<Asset>().WithMany().HasForeignKey(a => a.AssetId).OnDelete(DeleteBehavior.Cascade);
            annotation.HasIndex(a => new { a.AssetId, a.Status });
        });
    }
}
