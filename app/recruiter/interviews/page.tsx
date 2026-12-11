"use client"
import { useState, useMemo, useEffect, useRef } from "react"
import { Breadcrumbs } from "@/components/breadcrumbs"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Plus, Calendar, Clock, CheckCircle2, XCircle } from "lucide-react"
import { StatCard } from "@/components/stat-card"
import { InterviewTable } from "@/components/interview/interview-table"
import { InterviewFilters } from "@/components/interview/interview-filters"
import { WaitingList, type ScheduleBatchProps } from "@/components/interview/waiting-list"
import { ScheduleInterviewModal } from "@/components/interview/schedule-interview-modal"
import { InterviewDetailModal, type InterviewDetail } from "@/components/interview/interview-detail-modal"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { isWithinInterval, parseISO, format } from "date-fns"
import type { DateRange } from "react-day-picker" // Import DateRange
import { useRecruiterApplicationsStore } from "@/store/recruiterApplication"
import { useInterviewStore } from "@/store/useInterviewStore"
import { useJobStore } from "@/store/jobStore"
import { useCursorStore, type Cursor } from "@/store/nextCursorStore"
import axios from "axios"
import { Spinner } from "@/components/ui/spinner"
import toast from "react-hot-toast"


interface Job {
    id: string;
    title: string;
}

interface Stats {
    upcoming: number;
    completed: number;
    rejected: number;
    today: number;
}

interface ApplicationList {
    CId: string;
    Cname: string;
    resumeMimeType: string;
    resumeUrl: string;
    JId: string[];
    Jname: string[];
}
// Mock interviews data for the recruiter


export default function RecruiterInterviewsPage() {
    //const [interviews, setInterviews] = useState(mockInterviews)
    const [activeTab, setActiveTab] = useState("interviews")
    const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false)
    const [selectedInterview, setSelectedInterview] = useState<InterviewDetail | null>(null)
    const { setApplications } = useRecruiterApplicationsStore()
    const { setInterviews, interviews } = useInterviewStore()
    const [trigger, setTrigger] = useState(false)
    const [selectedApplicationIds, setSelectedApplicationIds] = useState<string[]>([])
    const [applicationList, setApplicationList] = useState<ApplicationList[]>([])
    const [response, setResponse] = useState(false)
    const [jobs, setJobs] = useState<Job[]>([])
    const [loading, setLoading] = useState(false)
    const { cursor, hasMore, setPage } = useCursorStore()
    const [intialLoading, setIntialLoading] = useState(true)
    const [secondCursor, setSecondCursor] = useState<Cursor | null>(null)
    const [secondHasMore, setSecondHasMore] = useState(false)
    const [thirdCursor, setThirdCursor] = useState<Cursor | null>(null)
    const [thirdHasMore, setThirdHasMore] = useState(false)
    const [interviewLoading, setInterviewLoading] = useState(false)
    const [stat, setStat] = useState<Stats>({
        upcoming: 0,
        completed: 0,
        rejected: 0,
        today: 0,
    })
    // Filter states
    const [searchQuery, setSearchQuery] = useState("")
    const [statusFilter, setStatusFilter] = useState("all")
    const [jobFilter, setJobFilter] = useState("all")
    const [dateRange, setDateRange] = useState<DateRange | undefined>()
    const [status, setStatus] = useState("")
    const [job, setJob] = useState("")
    const [search, setSearch] = useState("")
    const [startDate, setStartDate] = useState<Date | null>(null)
    const [endDate, setEndDate] = useState<Date | null>(null)
    const observerRef = useRef<IntersectionObserver | null>(null);
    const loadingRef = useRef(false);

    const fetchMore = async () => {
        if (loadingRef.current || !hasMore || !cursor) return;

        try {
            loadingRef.current = true;
            setLoading(true);
            console.log("fetching more");
            const payload = { status, job, startDate, endDate, search, cursor }
            const res = await axios.post("/api/recruiter/get_interview", payload, { withCredentials: true })
            setInterviews([...interviews, ...res.data.interviews])
            setThirdCursor(res.data.cursor)
            setThirdHasMore(res.data.hasMore)
        } catch (error) {
            console.log(error)
        } finally {
            setLoading(false);
            loadingRef.current = false;
        }
    };

    const setLoaderRef = (node: HTMLDivElement | null) => {
        if (!node) return;

        if (observerRef.current) {
            observerRef.current.disconnect();
        }

        observerRef.current = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    fetchMore();
                }
            },
            { rootMargin: "100px" }
        );

        observerRef.current.observe(node);
    };

    useEffect(() => {
        const fetch = async () => {
            setIntialLoading(true)

            try {
                await Promise.all([
                    axios.post("/api/recruiter/get_waitlist", { withCredentials: true })
                        .then((res) => {
                            console.log(res.data)
                            if (res.status === 200) {
                                setApplications(res.data.applications)
                                setSecondCursor(res.data.cursor)
                                setSecondHasMore(res.data.hasMore)
                            }
                        })
                        .catch((err) => console.log("Error fetching waitiing list: ", err)),
                    axios.get("/api/recruiter/stats/interview", { withCredentials: true })
                        .then((res) => {
                            console.log(res.data)
                            if (res.status === 200) {
                                setStat(res.data)
                            }
                        })
                        .catch((err) => console.log("Error fetching stats: ", err)),
                    axios.post("/api/recruiter/get_interview", { withCredentials: true })
                        .then((res) => {
                            console.log(res.data)
                            if (res.status === 200) {
                                setInterviews(res.data.interviews)
                                setThirdCursor(res.data.cursor)
                                setThirdHasMore(res.data.hasMore)
                            }
                        })
                        .catch((err) => console.log("Error fetching interviews: ", err)),
                    axios.get("/api/getjob", { withCredentials: true })
                        .then((res) => {
                            console.log(res.data)
                            if (res.status === 200) {
                                setJobs(res.data.job)
                            }
                        })
                        .catch((err) => console.log("Error fetching jobs: ", err)),
                ])
            } finally {
                setIntialLoading(false)
            }
        }

        fetch()
    }, [trigger])

    useEffect(() => {
        if (intialLoading || loading) return

        if (activeTab === "interviews") {
            console.log("running")
            setPage({ cursor: thirdCursor, hasMore: thirdHasMore })
        } else if (activeTab === "waiting-list") {
            console.log("waiting")
            setPage({ cursor: secondCursor, hasMore: secondHasMore })
        }
    }, [activeTab, trigger, intialLoading, loading])

    useEffect(() => {
        if (!cursor) return
        console.log(cursor)
    }, [cursor])


    const completeInterview = async (id: string) => {
        try {
            setLoading(true)
            const response = await axios.post(`/api/recruiter/complete_interview`, {
                interviewId: id,
                status: "COMPLETED"
            }, { withCredentials: true });
            console.log(response.data);
            if (response.status === 200) {
                toast.success(response.data?.message || "Interview completed successfully");
                setTrigger(!trigger);
            }

        } catch (err) {
            if (axios.isAxiosError(err)) {
                console.error("Form submission error:", err.response?.data?.error);
                toast.error(err.response?.data?.error || "Failed to complete interview");
            } else {
                console.error("Unexpected error:", err);
                toast.error("An unexpected error occurred");
            }

        } finally {
            setLoading(false);
        }
    };

    const cancelInterview = async (id: string) => {
        try {
            setLoading(true)
            const response = await axios.delete(`/api/recruiter/cancel_interview/${id}`, { withCredentials: true });
            console.log(response.data);
            if (response.status === 200) {
                toast.success(response.data?.message || "Interview cancelled successfully");
                setTrigger(!trigger);
            }

        } catch (err) {
            if (axios.isAxiosError(err)) {
                console.error("Form submission error:", err.response?.data?.error);
                toast.error(err.response?.data?.error || "Failed to cancel interview");
            } else {
                console.error("Unexpected error:", err);
                toast.error("An unexpected error occurred");
            }

        } finally {
            setLoading(false);
        }
    };

    const hireInterview = async (id: string) => {
        try {
            setLoading(true)
            const response = await axios.post(`/api/recruiter/complete_interview`, {
                interviewId: id,
                status: "CONFIRMED"
            }, { withCredentials: true });
            console.log(response.data);
            if (response.status === 200) {
                toast.success(response.data?.message || "Interview hired successfully");
                setTrigger(!trigger);
            }

        } catch (err) {
            if (axios.isAxiosError(err)) {
                console.error("Form submission error:", err.response?.data?.error);
                toast.error(err.response?.data?.error || "Failed to hire candidate");
            } else {
                console.error("Unexpected error:", err);
                toast.error("An unexpected error occurred");
            }

        } finally {
            setLoading(false);
        }
    };

    const rejectInterview = async (id: string) => {
        try {
            setLoading(true)
            const response = await axios.post(`/api/recruiter/complete_interview`, {
                interviewId: id,
                status: "CANCELLED"
            }, { withCredentials: true });
            console.log(response.data);
            if (response.status === 200) {
                setTrigger(!trigger);
            }

        } catch (error) {
            console.error("Error completing interview:", error);
        } finally {
            setLoading(false);
        }
    };

    const prevSearchQueryRef = useRef("")

    useEffect(() => {
        const currentTrimmed = searchQuery.trim()
        const prevTrimmed = prevSearchQueryRef.current.trim()

        if (currentTrimmed === prevTrimmed) {
            prevSearchQueryRef.current = searchQuery
            return
        }

        const timeoutId = setTimeout(async () => {
            console.log("Search:", currentTrimmed);
            setSearch(currentTrimmed)
            prevSearchQueryRef.current = searchQuery;
            const payload = { status, job, startDate, endDate, search: currentTrimmed, cursor: null }
            console.log(payload)
            try {
                setInterviewLoading(true)
                const res2 = await axios.post("/api/recruiter/get_interview", payload, { withCredentials: true })
                console.log(res2.data)
                if (res2.status === 200) {
                    setInterviews(res2.data.interviews)
                    setThirdCursor(res2.data.cursor)
                    setThirdHasMore(res2.data.hasMore)
                }

            } catch (err) {
                console.log("Error fetching interviews: ", err)
            } finally {
                setInterviewLoading(false)
            }


        }, 500);

        return () => clearTimeout(timeoutId);
    }, [searchQuery]);



    useEffect(() => {
        if (intialLoading) {
            return
        }
        if (statusFilter === "all")
            setStatus("")
        else
            setStatus(statusFilter)

        if (jobFilter === "all")
            setJob("")
        else
            setJob(jobFilter)


        setStartDate(dateRange?.from || null)
        setEndDate(dateRange?.to || null)

    }, [statusFilter, jobFilter, dateRange])

    useEffect(() => {
        const payload = {
            status,
            job,
            startDate,
            endDate,
            search,
            cursor: null
        }

        console.log(payload)
        const fetch = async () => {
            try {
                setInterviewLoading(true)
                const res2 = await axios.post("/api/recruiter/get_interview", payload, { withCredentials: true })
                console.log(res2.data)
                if (res2.status === 200) {
                    setInterviews(res2.data.interviews)
                    setThirdCursor(res2.data.cursor)
                    setThirdHasMore(res2.data.hasMore)
                }

            } catch (err) {
                console.log("Error fetching interviews: ", err)
            } finally {
                setInterviewLoading(false)
            }
        }
        fetch()
    }, [status, job, startDate, endDate])




    const stats = [
        {
            title: "Upcoming",
            value: stat.upcoming,
            icon: Calendar,
        },
        { title: "Today", value: stat.today, icon: Clock, description: `${new Date().toLocaleDateString("en-IN")}` },
        { title: "Completed", value: stat.completed, icon: CheckCircle2 },
        { title: "Canceled", value: stat.rejected, icon: XCircle },
    ]

    const handleSchedule = (values: any) => {
        if (values) {
            setResponse(true)
        }
    }

    const openScheduleModal = (applicationIds: string[] = []) => {

        setSelectedApplicationIds(applicationIds)
        setIsScheduleModalOpen(true)
    }

    return (
        <main className="py-8 sm:py-12">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <Breadcrumbs items={[{ label: "Recruiter", href: "/recruiter/dashboard" }, { label: "Interviews" }]} />

                <PageHeader
                    title="Interview Management"
                    description="Schedule and manage your candidate interviews in one place."
                >
                    {/* <Button onClick={() => openScheduleModal()}>
                        <Plus className="mr-2 h-4 w-4" />
                        Schedule Interview
                    </Button> */}
                </PageHeader>

                {/* Stats */}
                {!intialLoading ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mt-8">
                        {stats.map((stat) => (
                            <StatCard key={stat.title} {...stat} />
                        ))}
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mt-8">
                        {[1, 2, 3, 4].map((val) => (
                            <div className="bg-muted-foreground/50 border border-border rounded-lg animate-pulse h-35" key={val}>

                            </div>
                        ))}
                    </div>
                )}

                {/* Tabs */}
                <Tabs defaultValue="interviews" className="mt-12" onValueChange={setActiveTab}>
                    <div className="flex items-center justify-between mb-6">
                        {!intialLoading ? <TabsList className="grid w-[400px] grid-cols-2">
                            <TabsTrigger value="interviews" className="flex items-center gap-2">
                                <Calendar className="h-4 w-4" />
                                Interviews
                            </TabsTrigger>
                            <TabsTrigger value="waiting-list" className="flex items-center gap-2">
                                <Clock className="h-4 w-4" />
                                Waiting List
                            </TabsTrigger>
                        </TabsList> : <div className="w-[400px] h-10 bg-muted-foreground/50 border border-border rounded-lg animate-pulse">

                        </div>}
                    </div>

                    <TabsContent value="waiting-list" className="mt-0 border-none p-0">
                        <WaitingList
                            setTrigger={setTrigger}
                            trigger={trigger}
                            response={response}
                            setApplicationsList={setApplicationList}
                            onScheduleBatch={(props: ScheduleBatchProps) => {
                                openScheduleModal(props.applicationIds)
                            }}
                        />
                    </TabsContent>

                    <TabsContent value="interviews" className="mt-0 border-none p-0">
                        {/* Filters */}
                        <div className="flex flex-col gap-4">
                            <div className="flex items-center justify-between">
                                <h2 className="text-2xl font-bold tracking-tight">Upcoming Interviews</h2>
                                {!intialLoading && <Badge variant="outline" className="font-medium">
                                    {interviews?.length} Scheduled
                                </Badge>}
                            </div>
                            {!intialLoading ? <InterviewFilters
                                searchQuery={searchQuery}
                                onSearchChange={setSearchQuery}
                                statusFilter={statusFilter}
                                onStatusChange={setStatusFilter}
                                jobFilter={jobFilter}
                                onJobChange={setJobFilter}
                                dateRange={dateRange}
                                onDateRangeChange={setDateRange}
                                jobs={jobs.map((j) => ({ id: j.id, title: j.title }))}
                                onClear={() => {
                                    setSearchQuery("")
                                    setStatusFilter("all")
                                    setJobFilter("all")
                                    setDateRange(undefined)
                                    setTrigger(!trigger)
                                }}
                            /> : <div className="w-full h-15 bg-muted-foreground/50 border border-border rounded-lg animate-pulse">

                            </div>}
                        </div>

                        {/* Table */}
                        <div className="mt-6">
                            {(!intialLoading && !interviewLoading) ? <><InterviewTable
                                interviews={interviews?.map((int) => {
                                    return {
                                        id: int.id,
                                        candidateName: int.application.candidate.user.name,
                                        jobTitle: int.application.job.title,
                                        type: int.type.split("_").join(" ").toUpperCase(),
                                        date: new Date(int.startAt).toLocaleString("en-IN", {
                                            day: "2-digit",
                                            month: "short",
                                            year: "numeric",
                                            hour: "2-digit",
                                            minute: "2-digit",
                                            hour12: true,
                                        }),
                                        status: int.status
                                    }
                                })}
                                onViewDetails={(id) => {
                                    const int = interviews.find((i) => i.id === id);
                                    if (int) {
                                        setSelectedInterview({
                                            id: int.id,
                                            candidateName: int.application.candidate.user.name,
                                            jobTitle: int.application.job.title,
                                            type: int.type.split("_").join(" ").toUpperCase(),
                                            date: new Date(int.startAt).toLocaleDateString("en-IN", {
                                                timeZone: "Asia/Kolkata",
                                                day: "2-digit",
                                                month: "short",
                                                year: "numeric",
                                            }),
                                            time: new Date(int.startAt).toLocaleTimeString("en-IN", {
                                                timeZone: "Asia/Kolkata",
                                                hour: "2-digit",
                                                minute: "2-digit",
                                                hour12: true,
                                            }),
                                            status: int.status,
                                            duration: int.duration.toString(),
                                            location: int.location || "",
                                            meetingLink: int.meetingLink || "",
                                            phno: int.phno || "",
                                            notes: int.notes || "",
                                            recruiterName: "",
                                            resumeId: int.application.resume.id,
                                            resumeUrl: int.application.resume.resumeUrl,
                                            resumeName: int.application.resume.resumeName,
                                            resumeType: int.application.resume.resumeMimeType,
                                        })
                                    }
                                }}
                                loading={loading}
                                onHire={(int) => {
                                    hireInterview(int.id)
                                }}
                                onReject={(int) => {
                                    rejectInterview(int.id)
                                }}
                                onCancel={(int) => {
                                    cancelInterview(int.id)
                                }}
                                onMarkCompleted={(int) => {
                                    completeInterview(int.id)
                                }}
                            />
                                {hasMore && <div ref={setLoaderRef} className="w-full flex justify-center items-center mt-5">
                                    <Spinner className="w-10 h-10" />
                                </div>}
                            </> : <div className="w-full h-50 bg-muted-foreground/50 border border-border rounded-lg animate-pulse">

                            </div>}

                        </div>
                    </TabsContent>
                </Tabs>

                {/* Modals */}
                <ScheduleInterviewModal
                    open={isScheduleModalOpen}
                    onOpenChange={setIsScheduleModalOpen}
                    onSchedule={handleSchedule}
                    setTrigger={setTrigger}
                    trigger={trigger}
                    applications={applicationList}
                    selectedApplicationIds={selectedApplicationIds}
                />

                {selectedInterview && <InterviewDetailModal
                    interview={selectedInterview}
                    open={!!selectedInterview}
                    trigger={trigger}
                    setTrigger={setTrigger}
                    onOpenChange={(open) => !open && setSelectedInterview(null)}
                    isRecruiter={true}
                />}
            </div>
        </main>
    )
}
