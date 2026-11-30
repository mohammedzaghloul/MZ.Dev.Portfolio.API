#region Using
using Link.Dev.Profolie.BLL.AutoMapper;
using Link.Dev.Profolie.BLL.interfaces;
using Link.Dev.Portfolio.BLL.interfaces;
using Link.Dev.Profolie.BLL.interfaces.Upload;
using Link.Dev.Profolie.BLL.Services;
using Link.Dev.Portfolio.BLL.Services;
using Link.Dev.Profolie.BLL.Services.Upload;
using Link.Dev.Profolie.DAL.Data;
using Link.Dev.Profolie.DAL.Model;
using Link.Dev.Profolie.DAL.Repository;
using Link.Dev.Profolie.DAL.UnitOfWorks;
using Microsoft.EntityFrameworkCore;
using Link.Dev.Portfolio.BLL.Helper;
using Link.Dev.Portfolio.BLL.Helpers;
#endregion

namespace Link.Dev.Profolie.Api.ExMethod
{
    public static class CollectionServices
    {
        public static IServiceCollection AddApplicationServices(this IServiceCollection services, IConfiguration configuration)
        {
            services.AddHttpContextAccessor();
            services.AddMemoryCache();
           services.AddDbContext<ApplicationDbContext>(db =>
           {
                db.UseSqlServer(configuration.GetConnectionString("DefaultConnection"));
           });       
            services.AddAutoMapper(a => a.AddProfile(new MappingAutoMapper()));
            services.AddTransient<ImageUrlResolver>();
            services.AddScoped<IUnitOfWork, UnitOfWork>();
            services.AddScoped(typeof(IGenericRepository<>), typeof(GenericRepository<>));
            services.AddScoped<IAccountServices, AccountServicse>();
            services.AddScoped<IEmailSender, EmailSenderService>();
            //  OAuth provider settings used by AccountServicse and the Facebook
            //  deletion controller.
            services.Configure<GoogleSettings>(configuration.GetSection("Google"));
            services.Configure<FacebookSettings>(configuration.GetSection("Facebook"));
            services.AddScoped<ISiteSettingService, SiteSettingService>();
            services.AddScoped<ITokenService, TokenService>();
            services.AddScoped<IProjectServices, ProjectServices>();
            services.AddScoped<IContactService, ContactService>();
            services.AddScoped<ISkillService, SkillService>();
            services.AddScoped<IProjectSkillService, ProjectSkillService>();
            services.AddScoped<IUserProfileService, UserProfileService>();
            services.AddScoped<IExperienceService, ExperienceService>();
            services.AddScoped<ICvService, CvService>();
            services.AddScoped<IAdminService, AdminService>();
            services.AddSingleton<IPdfService, PdfService>();
            services.Configure<PdfSettings>(configuration.GetSection("Pdf"));
            services.AddScoped<IVisitorMessageService, VisitorMessageService>();
            services.AddScoped<IAttachmentService, AttachmentService>();
            services.AddHttpClient();
            services.AddScoped<ICvParserService, CvParserService>();          
            //   Controllers   
            services.AddControllers()
                .AddJsonOptions(options =>
                {
                    options.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;
                    options.JsonSerializerOptions.WriteIndented     = true;
                    options.JsonSerializerOptions.Converters.Add(new Link.Dev.Portfolio.BLL.Helper.DateOnlyJsonConverter());
                    options.JsonSerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter());
                });

            return services;
        }
    }
}
