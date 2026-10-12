namespace Link.Dev.Profolie.BLL.ErrorException
{
    /// <summary>
    /// Thrown when a requested resource does not exist. The global exception
    /// middleware maps it to a 404.
    ///
    /// This class used to be declared in the namespace "Link.Dev.E_Commerce.BLL.Services.ErrorException"
    /// — a copy/paste leftover from another project — even though it lives in this
    /// Portfolio project. Every service then needed that unrelated using directive, and
    /// anyone tidying the usings away would break the build at random.
    /// </summary>
    public class NotFoundException : Exception
    {
        public NotFoundException(string message) : base(message)
        {

        }
    }
}
