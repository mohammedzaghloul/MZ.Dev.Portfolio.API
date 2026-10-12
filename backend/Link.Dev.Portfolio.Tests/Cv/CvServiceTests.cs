using Link.Dev.Profolie.BLL.Dto.CvDto;
using Link.Dev.Profolie.BLL.Services;
using Link.Dev.Profolie.DAL.Data;
using Link.Dev.Profolie.DAL.UnitOfWorks;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Link.Dev.Portfolio.Tests.Cv;

/// <summary>
/// CRUD and visibility rules for CVs.
///
/// Runs against the EF in-memory provider, so the suite never opens a connection
/// to the development database or the QA database.
/// </summary>
public class CvServiceTests : IDisposable
{
    private const string Owner = "user-owner";
    private const string Intruder = "user-someone-else";

    private readonly ApplicationDbContext _context;
    private readonly CvService _service;

    public CvServiceTests()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase($"cv-tests-{Guid.NewGuid()}")
            .Options;

        _context = new ApplicationDbContext(options);
        _service = new CvService(new UnitOfWork(_context));
    }

    public void Dispose() => _context.Dispose();

    private static CreateCvDto ValidDto(string fullName = "Jane Doe") => new()
    {
        Title = "My CV",
        FullName = fullName,
        JobTitle = "Engineer",
        Summary = "A summary.",
        Email = "jane@example.com"
    };

    [Fact]
    public async Task Create_returns_the_saved_cv_to_its_owner()
    {
        var created = await _service.CreateAsync(Owner, ValidDto());

        Assert.Equal(Owner, created.UserId);
        Assert.Equal("Jane Doe", created.FullName);
        Assert.False(string.IsNullOrWhiteSpace(created.Slug));
    }

    [Fact]
    public async Task GetById_returns_the_cv_for_its_owner()
    {
        var created = await _service.CreateAsync(Owner, ValidDto());

        var found = await _service.GetByIdAsync(int.Parse(created.Id), Owner);

        Assert.NotNull(found);
        Assert.Equal(created.Id, found!.Id);
    }

    [Fact]
    public async Task GetById_refuses_someone_elses_cv()
    {
        var created = await _service.CreateAsync(Owner, ValidDto());

        var found = await _service.GetByIdAsync(int.Parse(created.Id), Intruder);

        // Null, not a Forbidden: a caller must not be able to probe which CV ids
        // exist by comparing 404 against 403.
        Assert.Null(found);
    }

    [Fact]
    public async Task Update_refuses_someone_elses_cv()
    {
        var created = await _service.CreateAsync(Owner, ValidDto());

        var updated = await _service.UpdateAsync(int.Parse(created.Id), Intruder, ValidDto("Hijacked"));

        Assert.Null(updated);

        // The stored document is untouched.
        var stillMine = await _service.GetByIdAsync(int.Parse(created.Id), Owner);
        Assert.Equal("Jane Doe", stillMine!.FullName);
    }

    [Fact]
    public async Task Delete_refuses_someone_elses_cv()
    {
        var created = await _service.CreateAsync(Owner, ValidDto());

        var deleted = await _service.DeleteAsync(int.Parse(created.Id), Intruder);

        Assert.False(deleted);
        Assert.NotNull(await _service.GetByIdAsync(int.Parse(created.Id), Owner));
    }

    [Fact]
    public async Task List_returns_only_the_callers_own_cvs()
    {
        await _service.CreateAsync(Owner, ValidDto("Owner CV"));
        await _service.CreateAsync(Intruder, ValidDto("Someone Else CV"));

        var mine = await _service.GetMyCvsAsync(Owner);

        Assert.Single(mine);
        Assert.Equal("Owner CV", mine[0].FullName);
    }

    [Fact]
    public async Task Public_lookup_requires_the_cv_to_be_published()
    {
        var private_ = await _service.CreateAsync(Owner, ValidDto());
        private_.IsPublic = false;
        await _service.UpdateAsync(int.Parse(private_.Id), Owner, ToDto(private_, isPublic: false));

        Assert.Null(await _service.GetBySlugPublicAsync(private_.Slug));
    }

    [Fact]
    public async Task Public_lookup_returns_a_published_cv()
    {
        var cv = await _service.CreateAsync(Owner, ValidDto("Public Jane"));
        await _service.UpdateAsync(int.Parse(cv.Id), Owner, ToDto(cv, isPublic: true));

        var found = await _service.GetBySlugPublicAsync(cv.Slug);

        Assert.NotNull(found);
        Assert.Equal("Public Jane", found!.FullName);
    }

    [Fact]
    public async Task Round_trips_a_section_list_unchanged()
    {
        var dto = ValidDto();
        dto.Skills = new List<string> { "C#", "SQL" };
        dto.Experiences = new List<string> { "Engineer | Acme | 2021 | London" };

        var created = await _service.CreateAsync(Owner, dto);
        var found = await _service.GetByIdAsync(int.Parse(created.Id), Owner);

        Assert.Equal(new[] { "C#", "SQL" }, found!.Skills);
        Assert.Equal(new[] { "Engineer | Acme | 2021 | London" }, found.Experiences);
    }

    [Fact]
    public async Task Generated_slugs_do_not_collide()
    {
        var first = await _service.CreateAsync(Owner, ValidDto("Same Name"));
        var second = await _service.CreateAsync(Owner, ValidDto("Same Name"));

        Assert.NotEqual(first.Slug, second.Slug);
    }

    /// <summary>Rebuilds a create DTO from a response DTO for round-trip updates.</summary>
    private static CreateCvDto ToDto(CvResponseDto cv, bool isPublic) => new()
    {
        Title = cv.Title,
        FullName = cv.FullName,
        JobTitle = cv.JobTitle,
        Summary = cv.Summary,
        Email = cv.Email,
        Phone = cv.Phone,
        Location = cv.Location,
        LinkedInUrl = cv.LinkedInUrl,
        TemplateKey = cv.TemplateKey,
        IsPublic = isPublic,
        Skills = cv.Skills,
        Experiences = cv.Experiences,
        Educations = cv.Educations,
        Projects = cv.Projects,
        Languages = cv.Languages,
        Certificates = cv.Certificates
    };
}