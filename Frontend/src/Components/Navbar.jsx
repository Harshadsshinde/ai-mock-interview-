import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";

const Navbar = () => {
  const { user, logout } = useAuth();

  return (
    <div className="fixed w-full top-6 z-50 flex justify-center px-4">
      <motion.nav
        className="flex justify-between items-center px-5 md:px-8 py-3 w-full max-w-5xl bg-white/85 backdrop-blur-xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.06)] rounded-2xl md:rounded-full"
        initial={{ opacity: 0, y: -30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      >
        <motion.div
          className="text-xl md:text-2xl font-extrabold tracking-tight cursor-pointer bg-gradient-to-br from-indigo-600 to-teal-600 bg-clip-text text-transparent"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          <Link to="/">InterviewAI</Link>
        </motion.div>

        {user ? (
          <motion.div className="flex items-center gap-3 md:gap-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Link to="/history" className="text-sm md:text-base text-gray-700 font-semibold hover:text-indigo-600 transition-colors">
              History
            </Link>
            <span className="hidden sm:inline text-gray-700 font-medium">
              Hey, <span className="text-indigo-600 font-bold">{user.name}</span>
            </span>
            <motion.button
              onClick={logout}
              className="bg-gray-100 text-gray-700 font-semibold px-4 md:px-5 py-2 rounded-full border border-gray-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all shadow-sm"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
            >
              Logout
            </motion.button>
          </motion.div>
        ) : (
          <motion.div className="flex items-center gap-2 md:gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
            <Link to="/login" className="px-4 md:px-5 py-2 text-gray-600 font-semibold hover:text-indigo-600 transition-all rounded-full hover:bg-gray-50">
              Sign In
            </Link>
            <Link to="/register" className="px-4 md:px-6 py-2 bg-gray-900 text-white font-medium rounded-full shadow-md hover:shadow-lg hover:bg-gray-800 transition-all">
              Get Started
            </Link>
          </motion.div>
        )}
      </motion.nav>
    </div>
  );
};

export default Navbar;
