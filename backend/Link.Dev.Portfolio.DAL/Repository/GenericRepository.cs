using Link.Dev.Profolie.DAL.Data;
using Link.Dev.Profolie.DAL.Model;
using Link.Dev.Profolie.DAL.Repository;
using Microsoft.EntityFrameworkCore;
using System.Linq;
using System.Linq.Expressions;

public class GenericRepository<T> : IGenericRepository<T> where T : ModelBase
{
    private readonly ApplicationDbContext dbContext;

    public GenericRepository(ApplicationDbContext dbContext)
    {
        this.dbContext = dbContext;
    }

    public async Task<bool> AddAsync(T entity)
    {
        // Previously this returned true even when entity was null, so a caller got
        // success confirmation for a silent no-op.
        if (entity == null)
            return false;

        await dbContext.Set<T>().AddAsync(entity);
        return true;
    }

    public Task<bool> DeleteAsync(T entity)
    {
        // Was `async` with no await (CS1998) and no null guard, so Remove(null) threw
        // ArgumentNullException out of a method that claims to report success.
        if (entity == null)
            return Task.FromResult(false);

        dbContext.Set<T>().Remove(entity);
        return Task.FromResult(true);
    }

    public async Task<IReadOnlyList<T>> GetAllAsync()
    {
        return await dbContext.Set<T>().AsNoTracking().ToListAsync();
    }

    public async Task<IReadOnlyList<T>> FindAsync(
        Expression<Func<T, bool>> predicate,
        Func<IQueryable<T>, IOrderedQueryable<T>>? orderBy = null)
    {
        var query = dbContext.Set<T>().AsNoTracking().Where(predicate);
        if (orderBy != null)
            query = orderBy(query);
        return await query.ToListAsync();
    }

    public async Task<T?> GetByIdAsync(int id)
    {
        // Was `return entity!` — a null-forgiving operator that told the compiler a
        // missing row could never happen, while every other read path here is
        // AsNoTracking(). Tracked on purpose: the update/delete paths need it.
        return await dbContext.Set<T>().FindAsync(id);
    }

    public void Update(T entity)
    {
        if (entity != null)
            dbContext.Set<T>().Update(entity);
    }

    public IQueryable<T> Query()
    {
        return dbContext.Set<T>();
    }
}