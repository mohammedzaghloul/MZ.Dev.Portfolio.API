using Link.Dev.Profolie.DAL.Model;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Linq.Expressions;
using System.Text;

namespace Link.Dev.Profolie.DAL.Repository
{
    public interface IGenericRepository<T> where T : ModelBase
    {
        Task<IReadOnlyList<T>> GetAllAsync();

        /// <summary>Returns null when no row has that id. Tracked, for update/delete paths.</summary>
        Task<T?> GetByIdAsync(int id);

        /// <summary>
        /// Server-side filtered (and optionally ordered) read — avoids loading
        /// the whole table into memory just to filter by UserId.
        /// </summary>
        Task<IReadOnlyList<T>> FindAsync(
            Expression<Func<T, bool>> predicate,
            Func<IQueryable<T>, IOrderedQueryable<T>>? orderBy = null);

        Task<bool> AddAsync(T entity);
        void Update(T entity);
        Task<bool> DeleteAsync(T entity);

        IQueryable<T> Query();
    }
}
